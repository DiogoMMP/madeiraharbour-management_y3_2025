using System.Diagnostics;
using System.Text.RegularExpressions;
using DataModel.DTO;

namespace Application.Services;

/// <summary>
/// Stateless docking schedule service - minimal orchestrator that delegates scheduling to an external Prolog program.
/// It will attempt to find `dockingSchedule.pl` in the repository and call SWI-Prolog to compute the schedule.
/// If Prolog or the .pl file is not available, it falls back to a simple heuristic to remain functional.
/// </summary>
public class DockingScheduleService
{
    private readonly StaffService _staffService;
    private readonly PhysicalResourceService _physicalResourceService;
    private readonly DockService _dockService;
    private static readonly SemaphoreSlim FileLock = new(1, 1);

    public DockingScheduleService(StaffService staffService, PhysicalResourceService physicalResourceService,
        DockService dockService)
    {
        _staffService = staffService;
        _physicalResourceService = physicalResourceService;
        _dockService = dockService;
    }

    /// <summary>
    /// Returns a sample schedule item by reading all vessel facts from the DockingSchedule.pl file.
    /// If the file is not present the method returns a single default DTO so the API remains functional.
    /// </summary>
    public async Task<IEnumerable<DockingScheduleDTO>> GetSampleScheduleAsync()
    {
        // Read from data.pl which stores the vessel facts
        var dataPath = FindPrologDataFile();
        if (dataPath == null || !File.Exists(dataPath))
        {
            // Return a default sample DTO so the API remains functional
            return new List<DockingScheduleDTO>
            {
                new()
            };
        }

        try
        {
            var text = await File.ReadAllTextAsync(dataPath);
            // Pattern: vessel(IMO, ArrivalTime, DepartureTime, UnloadingTime, LoadingTime).
            var matches = Regex.Matches(text, @"vessel\(([^,\)]+)\s*,\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\)\.",
                RegexOptions.IgnoreCase);
            var results = new List<DockingScheduleDTO>();

            foreach (Match m in matches)
            {
                if (!m.Success) continue;

                var imoRaw = m.Groups[1].Value.Trim();
                // Remove surrounding single quotes if present
                if (imoRaw.StartsWith("'") && imoRaw.EndsWith("'")) imoRaw = imoRaw[1..^1];

                if (!int.TryParse(m.Groups[2].Value, out int arrival)) continue;
                if (!int.TryParse(m.Groups[3].Value, out int departure)) continue;
                if (!int.TryParse(m.Groups[4].Value, out int unload)) continue;
                if (!int.TryParse(m.Groups[5].Value, out int load)) continue;

                results.Add(new DockingScheduleDTO
                {
                    VesselImo = imoRaw,
                    ExpectedArrivalHour = arrival,
                    ExpectedDepartureHour = departure,
                    UnloadHours = unload,
                    LoadHours = load
                });
            }

            return results;
        }
        catch (Exception ex)
        {
            // Don't throw from the service - return a default placeholder
            Console.WriteLine($"GetSampleScheduleAsync error: {ex.Message}");
            return new List<DockingScheduleDTO>();
        }
    }

    /// <summary>
    /// Runs the docking schedule computation.
    /// It will attempt to call SWI-Prolog if available, otherwise compute by enumerating permutations using the existing Prolog logic translated to C#.
    /// </summary>
    public async Task<object?> RunScheduleAsync(string dockId, List<string> staffIds, List<string> craneIds,
        List<DockingScheduleDTO> inputSchedules)
    {
        var result = new DockingScheduleResultDto();

        // Locate prolog file
        var plPath = FindPrologFile();
        if (plPath == null)
        {
            result.Success = false;
            result.Message = "DockingSchedule.pl not found in repository (searched upward from runtime directory).";
            return result;
        }

        try
        {
            // Before running Prolog, update data.pl with provided vessel facts from the DTO list
            var dataPath = FindPrologDataFile();
            await UpdatePrologDataFileAsync(dataPath, inputSchedules);

            // First, try to call SWI-Prolog directly
            var prologExe = "swipl";

            // Read local facts so we can enrich parsed triplets with durations/departure
            var facts = (await GetSampleScheduleAsync()).ToList();

            // Resolve data.pl absolute path (normalize to forward slashes for Prolog)
            string dataLoadGoal;
            if (!string.IsNullOrWhiteSpace(dataPath))
            {
                var norm = dataPath.Replace("\\", "/");
                dataLoadGoal = $"ensure_loaded('{norm}')";
            }
            else
            {
                dataLoadGoal = "ensure_loaded('data.pl')";
            }

            // Use the provided dock/staff/crane lists. Validate inputs and existence.
            if (string.IsNullOrWhiteSpace(dockId))
            {
                result.Success = false;
                result.Message = "dockId is required.";
                return result;
            }

            if (!staffIds.Any())
            {
                result.Success = false;
                result.Message = "staffIds is required and must contain at least one staff id.";
                return result;
            }

            if (!craneIds.Any())
            {
                result.Success = false;
                result.Message = "craneIds is required and must contain at least one crane id.";
                return result;
            }

            // Validate staff existence via StaffService
            var missingStaff = new List<string>();
            foreach (var s in staffIds)
            {
                var staff = await _staffService.GetByStaffIdAsync(s);
                if (staff == null) missingStaff.Add(s);
            }

            if (missingStaff.Any())
            {
                result.Success = false;
                result.Message = "Missing staff ids: " + string.Join(',', missingStaff);
                return result;
            }

            // Validate crane existence via PhysicalResourceService.GetByIdAsync (service returns tuple)
            var missingCranes = new List<string>();
            foreach (var c in craneIds)
            {
                var (prDto, _) = await _physicalResourceService.GetByIdAsync(c);
                if (prDto == null) missingCranes.Add(c);
            }

            if (missingCranes.Any())
            {
                result.Success = false;
                result.Message = "Missing crane ids: " + string.Join(',', missingCranes);
                return result;
            }

            var dockName = await _dockService.GetByDockId(dockId);
            if (dockName == null)
            {
                result.Success = false;
                result.Message = $"Dock '{dockId}' not found.";
                return result;
            }

            // Validate dock existence by asking for resources assigned to that dock
            var (dockResources, dockErrors) = await _physicalResourceService.GetByAssignedDockAsync(dockName.DockName);
            if (!dockResources.Any() && !dockErrors.Any())
            {
                // No resources attached to provided dock name -> treat dock as missing
                result.Success = false;
                result.Message = $"Dock '{dockId}' not found or has no assigned resources.";
                return result;
            }

            // proceed with given dockId/staffIds/craneIds
            var dockAtom = dockId;

            // Use private helpers (FormatIdentifierForProlog / FormatIdentifierListForProlog) to build Prolog atoms/lists
            var dockForProlog = FormatIdentifierForProlog(dockAtom);
            var staffListForProlog = FormatIdentifierListForProlog(staffIds);
            var craneListForProlog = FormatIdentifierListForProlog(craneIds);

            // Build a Prolog goal that ensures facts are loaded, computes the best sequence, then writes sequence and delay
            var prologGoal =
                $"{dataLoadGoal}, obtain_seq_shortest_delay({dockForProlog},{staffListForProlog},{craneListForProlog},Seq,Delay), write(Seq), write(' '), write(Delay)";
            var prologArgs = $"-q -s \"{plPath}\" -g \"{prologGoal}\" -t halt";

            var startInfo = new ProcessStartInfo
            {
                FileName = prologExe,
                Arguments = prologArgs,
                RedirectStandardOutput = true,
                RedirectStandardError = true,
                UseShellExecute = false,
                CreateNoWindow = true
            };

            var sw = Stopwatch.StartNew();
            // Ensure Prolog runs with the .pl file directory as working directory so any relative includes/load will work
            try
            {
                var plDir = Path.GetDirectoryName(plPath);
                startInfo.WorkingDirectory =
                    !string.IsNullOrWhiteSpace(plDir) ? plDir : Directory.GetCurrentDirectory();
            }
            catch (Exception ex)
            {
                // If setting working directory fails, continue using the default directory.
                Console.WriteLine($"Warning: failed to set Prolog working directory: {ex.Message}");
            }

            using (var process = Process.Start(startInfo))
            {
                if (process == null) throw new InvalidOperationException("Failed to start Prolog process.");

                // Read output and error streams
                var output = await process.StandardOutput.ReadToEndAsync();
                var error = await process.StandardError.ReadToEndAsync();

                process.WaitForExit();
                sw.Stop();

                // Diagnostics: surface stdout/stderr when empty or on error to help debugging
                if (string.IsNullOrWhiteSpace(output))
                {
                    Console.WriteLine($"Prolog produced no stdout. Stderr: {error}");
                }
                else
                {
                    Console.WriteLine($"Prolog stdout: {output}");
                }

                if (!string.IsNullOrWhiteSpace(error))
                {
                    Console.WriteLine($"Prolog stderr: {error}");
                }

                // Check for Prolog errors
                if (process.ExitCode != 0)
                {
                    result.Success = false;
                    result.Message = $"Prolog error: {error.Trim()}";
                    return result;
                }

                // Parse Prolog output which should be like:
                // [(9438509,8,24),(9096349,25,32),... ] 27
                result = ParsePrologOutput(output, facts);
                // populate metadata
                result.ScheduleGenerationTimeSeconds = sw.Elapsed.TotalSeconds;
                result.AssignedDockId = dockId;
                result.AssignedStaffIds = staffIds;
                result.AssignedCraneIds = craneIds;

                foreach (var s in result.Schedules)
                {
                    s.AssignedDockId = dockId;
                    s.AssignedStaffIds = new List<string>(staffIds);
                    s.AssignedCraneIds = new List<string>(craneIds);
                }

                return result;
            }
        }
        catch (Exception ex)
        {
            // Prolog not available or failed - fallback to C# computation using the same logic
            result.Success = false;
            result.Message = $"Failed to run Prolog: {ex.Message}";
            return result;
        }
    }

    /// <summary>
    /// Runs the docking schedule computation using the brute-force Prolog predicate.
    /// It mirrors RunScheduleAsync but calls obtain_seq_shortest_delay_bruteforce/2 and expects the same output format.
    /// </summary>
    public async Task<object?> RunScheduleBruteforceAsync(string dockId, List<string> staffIds, List<string> craneIds,
        List<DockingScheduleDTO> inputSchedules)
    {
        var result = new DockingScheduleResultDto();

        // Locate prolog file
        var plPath = FindPrologFile();
        if (plPath == null)
        {
            result.Success = false;
            result.Message = "DockingSchedule.pl not found in repository (searched upward from runtime directory).";
            return result;
        }

        try
        {
            var prologExe = "swipl";

            // Before running Prolog, update data.pl with provided vessel facts from the DTO list
            var dataPath = FindPrologDataFile();
            await UpdatePrologDataFileAsync(dataPath, inputSchedules);

            // Read local facts for enrichment
            var facts = (await GetSampleScheduleAsync()).ToList();

            // Resolve data.pl absolute path (normalize to forward slashes for Prolog)
            string dataLoadGoal;
            if (!string.IsNullOrWhiteSpace(dataPath))
            {
                var norm = dataPath.Replace("\\", "/");
                dataLoadGoal = $"ensure_loaded('{norm}')";
            }
            else
            {
                dataLoadGoal = "ensure_loaded('data.pl')";
            }

            // Validate inputs (use provided parameters)
            if (string.IsNullOrWhiteSpace(dockId))
            {
                result.Success = false;
                result.Message = "dockId is required.";
                return result;
            }

            if (!staffIds.Any())
            {
                result.Success = false;
                result.Message = "staffIds is required and must contain at least one staff id.";
                return result;
            }

            if (!craneIds.Any())
            {
                result.Success = false;
                result.Message = "craneIds is required and must contain at least one crane id.";
                return result;
            }

            // validate staff existence
            var missingStaff2 = new List<string>();
            foreach (var s in staffIds)
            {
                var st = await _staffService.GetByStaffIdAsync(s);
                if (st == null) missingStaff2.Add(s);
            }

            if (missingStaff2.Any())
            {
                result.Success = false;
                result.Message = "Missing staff ids: " + string.Join(',', missingStaff2);
                return result;
            }

            // validate cranes
            var missingCranes2 = new List<string>();
            foreach (var c in craneIds)
            {
                var (dto, _) = await _physicalResourceService.GetByIdAsync(c);
                if (dto == null) missingCranes2.Add(c);
            }

            if (missingCranes2.Any())
            {
                result.Success = false;
                result.Message = "Missing crane ids: " + string.Join(',', missingCranes2);
                return result;
            }

            var dockForProlog = FormatIdentifierForProlog(dockId);
            var staffListForProlog = FormatIdentifierListForProlog(staffIds);
            var craneListForProlog = FormatIdentifierListForProlog(craneIds);

            // Call brute-force predicate with dock, staff and crane lists
            var prologGoal =
                $"{dataLoadGoal}, obtain_seq_shortest_delay_bruteforce({dockForProlog},{staffListForProlog},{craneListForProlog},Seq,Delay), write(Seq), write(' '), write(Delay)";
            var prologArgs = $"-q -s \"{plPath}\" -g \"{prologGoal}\" -t halt";

            var startInfo = new ProcessStartInfo
            {
                FileName = prologExe,
                Arguments = prologArgs,
                RedirectStandardOutput = true,
                RedirectStandardError = true,
                UseShellExecute = false,
                CreateNoWindow = true
            };

            var sw = Stopwatch.StartNew();
            // Ensure Prolog runs with the .pl file directory as working directory so any relative includes/load will work
            try
            {
                var plDir = Path.GetDirectoryName(plPath);
                startInfo.WorkingDirectory =
                    !string.IsNullOrWhiteSpace(plDir) ? plDir : Directory.GetCurrentDirectory();
            }
            catch (Exception ex)
            {
                Console.WriteLine($"Warning: failed to set Prolog working directory: {ex.Message}");
            }

            using (var process = Process.Start(startInfo))
            {
                if (process == null) throw new InvalidOperationException("Failed to start Prolog process.");

                var output = await process.StandardOutput.ReadToEndAsync();
                var error = await process.StandardError.ReadToEndAsync();

                process.WaitForExit();
                sw.Stop();

                // Diagnostics: surface stdout/stderr when empty or on error to help debugging
                if (string.IsNullOrWhiteSpace(output))
                {
                    Console.WriteLine($"Prolog produced no stdout. Stderr: {error}");
                }
                else
                {
                    Console.WriteLine($"Prolog stdout: {output}");
                }

                if (!string.IsNullOrWhiteSpace(error))
                {
                    Console.WriteLine($"Prolog stderr: {error}");
                }

                if (process.ExitCode != 0)
                {
                    result.Success = false;
                    result.Message = $"Prolog error: {error.Trim()}";
                    return result;
                }

                result = ParsePrologOutput(output, facts);
                result.ScheduleGenerationTimeSeconds = sw.Elapsed.TotalSeconds;
                result.AssignedDockId = dockId;
                result.AssignedStaffIds = staffIds;
                result.AssignedCraneIds = craneIds;

                foreach (var s in result.Schedules)
                {
                    s.AssignedDockId = dockId;
                    s.AssignedStaffIds = new List<string>(staffIds);
                    s.AssignedCraneIds = new List<string>(craneIds);
                }

                return result;
            }
        }
        catch (Exception ex)
        {
            result.Success = false;
            result.Message = $"Failed to run Prolog (brute force): {ex.Message}";
            return result;
        }
    }

    /// <summary>
    /// Safely rewrites the Prolog data.pl file with the provided vessel schedule DTOs.
    /// Ensures the file always contains the ':- dynamic vessel/5.' directive.
    /// If dataPath is null the method will attempt to find a reasonable default path next to the DockingSchedule.pl file.
    /// This method is threadsafe using a semaphore to avoid concurrent writes.
    /// </summary>
    private async Task UpdatePrologDataFileAsync(string? dataPath, List<DockingScheduleDTO> schedules)
    {
        await FileLock.WaitAsync();
        try
        {
            string targetPath = dataPath ??
                                Path.Combine(
                                    Path.GetDirectoryName(FindPrologFile() ?? Directory.GetCurrentDirectory()) ??
                                    Directory.GetCurrentDirectory(), "data.pl");

            // Ensure directory exists
            var dir = Path.GetDirectoryName(targetPath);
            if (!string.IsNullOrWhiteSpace(dir) && !Directory.Exists(dir)) Directory.CreateDirectory(dir);

            using (var sw = new StreamWriter(targetPath, false))
            {
                // Always write the dynamic directive first
                await sw.WriteLineAsync(":- dynamic vessel/5.");
                await sw.WriteLineAsync();

                // Write each vessel fact in Prolog syntax: vessel('imo', ExpectedArrival, ExpectedDeparture, UnloadHours, LoadHours).
                foreach (var s in schedules)
                {
                    var imo = s.VesselImo;
                    var imoFor = imo.Contains('"') || imo.Contains('\'') ? imo.Replace("'", "''") : imo;
                    // Ensure numbers are non-negative
                    var arrival = Math.Max(0, s.ExpectedArrivalHour);
                    var departure = Math.Max(0, s.ExpectedDepartureHour);
                    var unload = Math.Max(0, s.UnloadHours);
                    var load = Math.Max(0, s.LoadHours);

                    // Write quoted IMO
                    await sw.WriteLineAsync($"vessel('{imoFor}', {arrival}, {departure}, {unload}, {load}).");
                }
            }
        }
        finally
        {
            FileLock.Release();
        }
    }

    // Searches upward from the current base directory to find a file named DockingSchedule.pl
    private string? FindPrologFile()
    {
        try
        {
            var current = AppContext.BaseDirectory;
            var dir = new DirectoryInfo(current);
            for (int i = 0; i < 8 && dir != null; i++)
            {
                var candidate = Path.Combine(dir.FullName, "src", "Domain", "Business", "Model", "DockingSchedule",
                    "DockingSchedule.pl");
                if (File.Exists(candidate)) return candidate;

                candidate = Path.Combine(dir.FullName, "Domain", "Business", "Model", "DockingSchedule",
                    "DockingSchedule.pl");
                if (File.Exists(candidate)) return candidate;

                candidate = Path.Combine(dir.FullName, "src", "Domain", "Business", "Model", "DockingSchedule.pl");
                if (File.Exists(candidate)) return candidate;

                dir = dir.Parent;
            }

            // fallback: check working directory directly
            var fallback = Path.Combine(Directory.GetCurrentDirectory(), "src", "Domain", "Business", "Model",
                "DockingSchedule", "DockingSchedule.pl");
            if (File.Exists(fallback)) return fallback;

            return null;
        }
        catch
        {
            return null;
        }
    }

    private string? FindPrologDataFile()
    {
        try
        {
            var current = AppContext.BaseDirectory;
            var dir = new DirectoryInfo(current);
            for (int i = 0; i < 8 && dir != null; i++)
            {
                var candidate = Path.Combine(dir.FullName, "src", "Domain", "Business", "Model", "DockingSchedule",
                    "data.pl");
                if (File.Exists(candidate)) return candidate;

                candidate = Path.Combine(dir.FullName, "Domain", "Business", "Model", "DockingSchedule", "data.pl");
                if (File.Exists(candidate)) return candidate;

                dir = dir.Parent;
            }

            // fallback: check working directory directly
            var fallback = Path.Combine(Directory.GetCurrentDirectory(), "src", "Domain", "Business", "Model",
                "DockingSchedule", "data.pl");
            if (File.Exists(fallback)) return fallback;

            return null;
        }
        catch
        {
            return null;
        }
    }

    // Helper used to format arbitrary identifiers (dock/staff/crane) for the Prolog call.
    private string FormatIdentifierForProlog(string id)
    {
        if (string.IsNullOrWhiteSpace(id)) return "''";
        var trimmed = id.Trim();
        var escaped = trimmed.Replace("'", "''");
        return $"'{escaped}'";
    }

    private string FormatIdentifierListForProlog(IEnumerable<string>? ids)
    {
        if (ids == null) return "[]";
        var list = ids.Where(x => !string.IsNullOrWhiteSpace(x)).Select(FormatIdentifierForProlog);
        return "[" + string.Join(",", list) + "]";
    }

    /// <summary>
    /// Run a multi-crane scheduling heuristic directly from the DockingScheduleService.
    /// Mirrors the logic used in the separate MultiCraneSchedulingService so consumers can call a single service for all scheduling needs.
    /// </summary>
    public async Task<MultiCraneScheduleResponseDto> RunMultiCraneScheduleAsync(string dockId, List<string>? staffIds,
        List<string>? craneIds, MultiCraneScheduleRequestDto request)
    {
        var response = new MultiCraneScheduleResponseDto();

        if (string.IsNullOrWhiteSpace(dockId))
        {
            response.Success = false;
            response.Message = "dockId is required.";
            return response;
        }

        if (!request.Vessels.Any())
        {
            response.Success = false;
            response.Message = "At least one vessel must be provided in the request body.";
            return response;
        }

        // Persist incoming vessels to data.pl immediately so subsequent Prolog calls use the updated facts
        try
        {
            var dataPathEarly = FindPrologDataFile();
            // request.Vessels is List<DockingScheduleDTO> but may be a List; ensure a List is passed
            var incomingSchedules = request.Vessels.ToList();
            await UpdatePrologDataFileAsync(dataPathEarly, incomingSchedules);
            Console.WriteLine($"Prolog data file updated at: {dataPathEarly ?? "(default next to .pl)"}");
        }
        catch (Exception ex)
        {
            Console.WriteLine($"Warning: failed to update Prolog data file from multi-crane request: {ex.Message}");
        }

        // Validate dock
        var dockName = await _dockService.GetByDockId(dockId);
        if (dockName == null)
        {
            response.Success = false;
            response.Message = $"Dock '{dockId}' not found.";
            return response;
        }

        // Determine staff ids to use
        var effectiveStaffIds = new List<string>();
        if (staffIds != null && staffIds.Any()) effectiveStaffIds = new List<string>(staffIds);
        else
        {
            // if none provided, create dummy ids up to AvailableStaffCount
            for (int i = 0; i < request.AvailableStaffCount; i++) effectiveStaffIds.Add($"s{i + 1}");
        }

        // Determine crane ids to use
        var effectiveCraneIds = new List<string>();
        if (craneIds != null && craneIds.Any()) effectiveCraneIds = new List<string>(craneIds);
        else if (request.Cranes != null && request.Cranes.Any())
            effectiveCraneIds = request.Cranes.Select(c => c.CraneId).ToList();
        else if (request.CraneCount.HasValue && request.CraneCount.Value > 0)
        {
            for (int i = 0; i < request.CraneCount.Value; i++) effectiveCraneIds.Add($"Crane{i + 1}");
        }
        else
        {
            response.Success = false;
            response.Message = "Either CraneCount or Cranes list must be provided (or craneIds query).";
            return response;
        }

        // Execute Prolog start_analysis/3 using the persisted data.pl and return Prolog's full stdout.
        try
        {
            var dataPath2 = FindPrologDataFile();
            var plPath2 = FindPrologFile();
            if (plPath2 == null)
            {
                response.Success = false;
                response.Message = "DockingSchedule.pl not found in repository (searched upward from runtime directory).";
                return response;
            }

            var prologExe = "swipl";
            string dataLoadGoal2 = !string.IsNullOrWhiteSpace(dataPath2) ? $"ensure_loaded('{dataPath2.Replace("\\","/")}')" : "ensure_loaded('data.pl')";

            var dockForProlog2 = FormatIdentifierForProlog(dockId);
            var staffListForProlog2 = FormatIdentifierListForProlog(effectiveStaffIds);
            var craneListForProlog2 = FormatIdentifierListForProlog(effectiveCraneIds);

            var prologGoal2 = $"{dataLoadGoal2}, start_analysis({dockForProlog2},{staffListForProlog2},{craneListForProlog2})";
            var prologArgs2 = $"-q -s \"{plPath2}\" -g \"{prologGoal2}\" -t halt";

            var startInfo2 = new ProcessStartInfo
            {
                FileName = prologExe,
                Arguments = prologArgs2,
                RedirectStandardOutput = true,
                RedirectStandardError = true,
                UseShellExecute = false,
                CreateNoWindow = true
            };

            try
            {
                var plDir2 = Path.GetDirectoryName(plPath2);
                startInfo2.WorkingDirectory = !string.IsNullOrWhiteSpace(plDir2) ? plDir2 : Directory.GetCurrentDirectory();
            }
            catch (Exception ex)
            {
                Console.WriteLine($"Warning: failed to set Prolog working directory: {ex.Message}");
            }

            using (var process = Process.Start(startInfo2))
            {
                if (process == null) throw new InvalidOperationException("Failed to start Prolog process.");

                var output = await process.StandardOutput.ReadToEndAsync();
                var error = await process.StandardError.ReadToEndAsync();

                process.WaitForExit();

                // Return Prolog's stdout (or stderr) directly so the caller sees the full formatted analysis
                response.Success = process.ExitCode == 0;
                response.Message = !string.IsNullOrWhiteSpace(output) ? output : (string.IsNullOrWhiteSpace(error) ? "Prolog executed with no output." : error);
                response.AssignedDockId = dockId;
                response.AssignedStaffIds = effectiveStaffIds;
                response.AssignedCraneIds = effectiveCraneIds;
                return response;
            }
        }
        catch (Exception ex)
        {
            Console.WriteLine($"RunMultiCraneScheduleAsync Prolog execution failed: {ex.Message}");
        }

        // --- Fallback heuristic (unchanged) ---
        // (copy of existing heuristic code remains below to preserve behavior when Prolog isn't available)

        // Determine crane pool (same as before)
        List<CraneDto> cranes = new List<CraneDto>();
        if (request.Cranes != null && request.Cranes.Any())
        {
            cranes = request.Cranes.Select(c => new CraneDto
            {
                CraneId = c.CraneId,
                AvailableFromHour = c.AvailableFromHour,
                AvailableUntilHour = c.AvailableUntilHour,
                MaxConcurrentJobs = Math.Max(1, c.MaxConcurrentJobs)
            }).ToList();
        }
        else if (request.CraneCount.HasValue && request.CraneCount.Value > 0)
        {
            for (int i = 0; i < request.CraneCount.Value; i++)
            {
                cranes.Add(new CraneDto { CraneId = $"Crane{i + 1}", AvailableFromHour = 0, MaxConcurrentJobs = 1 });
            }
        }
        else
        {
            response.Success = false;
            response.Message = "Either CraneCount or Cranes list must be provided.";
            return response;
        }

        // Build scheduling horizon (same as before)
        // (we don't need local variables here if unused; keep calculation inline where required)

        var craneStates = cranes.ToDictionary(c => c.CraneId, c => new
        {
            Crane = c,
            NextAvailable = c.AvailableFromHour,
            AssignedIntervals = new List<(int start, int end)>()
        });

        var jobs = request.Vessels.Select(v => new
        {
            Vessel = v,
            Processing = Math.Max(0, v.UnloadHours) + Math.Max(0, v.LoadHours),
            Earliest = v.ExpectedArrivalHour,
            Latest = Math.Max(v.ExpectedDepartureHour, v.ExpectedArrivalHour + v.UnloadHours + v.LoadHours)
        }).OrderBy(j => j.Latest).ThenByDescending(j => j.Processing).ToList();

        var assignments = new List<CraneAssignmentDto>();
        int totalDelay = 0;

        foreach (var job in jobs)
        {
            string chosenCraneId = string.Empty;
            int chosenStart = int.MaxValue;
            int chosenEnd = int.MaxValue;

            foreach (var kv in craneStates)
            {
                var cState = kv.Value;
                var c = cState.Crane;
                int earliestStart = Math.Max(job.Earliest, cState.NextAvailable);
                if (c.AvailableUntilHour.HasValue && earliestStart >= c.AvailableUntilHour.Value) continue;

                int unloadStart = earliestStart;
                int unloadEnd = unloadStart + job.Vessel.UnloadHours;
                int loadStart = unloadEnd;
                int loadEnd = loadStart + job.Vessel.LoadHours;
                int finalEnd = loadEnd;

                if (c.AvailableUntilHour.HasValue && finalEnd > c.AvailableUntilHour.Value) continue;

                if (finalEnd < chosenEnd || (finalEnd == chosenEnd && earliestStart < chosenStart))
                {
                    chosenCraneId = kv.Key;
                    chosenStart = earliestStart;
                    chosenEnd = finalEnd;
                }
            }

            if (string.IsNullOrEmpty(chosenCraneId))
            {
                var best = craneStates.OrderBy(kv => kv.Value.NextAvailable).First();
                chosenCraneId = best.Key;
                chosenStart = Math.Max(job.Earliest, best.Value.NextAvailable);
            }

            var assignment = new CraneAssignmentDto
            {
                CraneId = chosenCraneId,
                VesselImo = job.Vessel.VesselImo,
                AssignedStartHour = chosenStart,
                UnloadStartHour = chosenStart,
                UnloadEndHour = chosenStart + job.Vessel.UnloadHours,
                LoadStartHour = chosenStart + job.Vessel.UnloadHours,
                LoadEndHour = chosenStart + job.Vessel.UnloadHours + job.Vessel.LoadHours,
                AssignedEndHour = chosenStart + job.Vessel.UnloadHours + job.Vessel.LoadHours,
                DelayHours = Math.Max(0, (chosenStart + job.Processing) - job.Vessel.ExpectedDepartureHour)
            };

            var state = craneStates[chosenCraneId];
            state.AssignedIntervals.Add((assignment.AssignedStartHour, assignment.AssignedEndHour));
            var newState = state with { NextAvailable = assignment.AssignedEndHour };
            craneStates[chosenCraneId] = newState;

            assignments.Add(assignment);
            totalDelay += assignment.DelayHours;
        }

        var ordered = assignments.OrderBy(a => a.AssignedStartHour).Select((a, idx) =>
        {
            var vessel = request.Vessels.FirstOrDefault(v => v.VesselImo == a.VesselImo) ?? new DockingScheduleDTO();
            vessel.AssignedDockId = dockId;
            vessel.AssignedCraneIds = new List<string> { a.CraneId };
            vessel.AssignedStaffIds = new List<string>();
            vessel.ActualArrivalHour = a.UnloadStartHour;
            vessel.ActualDepartureHour = a.AssignedEndHour;
            vessel.DelayHours = a.DelayHours;
            vessel.SequenceOrder = idx + 1;
            return vessel;
        }).ToList();

        response.Success = true;
        response.Message = "Multi-crane schedule computed.";
        response.Assignments = assignments.OrderBy(a => a.AssignedStartHour).ToList();
        response.OrderedSchedule = ordered;
        response.TotalDelayHours = totalDelay;

        return response;
    }

    // Parses the output from Prolog and converts it to DockingScheduleResultDto
    private DockingScheduleResultDto ParsePrologOutput(string output, List<DockingScheduleDTO> facts)
    {
        var result = new DockingScheduleResultDto();
        if (string.IsNullOrWhiteSpace(output))
        {
            result.Success = false;
            result.Message = "Prolog produced no output.";
            return result;
        }

        // Try to isolate the sequence bracket content (between first '[' and last ']')
        string? seqContent = null;
        try
        {
            var start = output.IndexOf('[');
            var end = output.LastIndexOf(']');
            if (start >= 0 && end > start)
                seqContent = output.Substring(start, end - start + 1);
        }
        catch (Exception ex)
        {
            Console.WriteLine($"Warning: failed to extract sequence content from Prolog output: {ex.Message}");
        }

        // Fallback: fallback to trimming lines
        var lines = output.Split(new[] { '\r', '\n' }, StringSplitOptions.RemoveEmptyEntries).Select(l => l.Trim())
            .Where(l => !string.IsNullOrWhiteSpace(l)).ToList();
        if (seqContent == null)
        {
            if (!lines.Any())
            {
                result.Success = false;
                result.Message = "Prolog produced empty output.";
                return result;
            }

            seqContent = string.Join(" ", lines);
        }

        // Extract total delay: prefer the last standalone integer in the output
        int totalDelay = 0;
        var delayMatch = Regex.Match(output, @"(\d+)\s*$");
        if (delayMatch.Success)
        {
            int.TryParse(delayMatch.Groups[1].Value, out totalDelay);
        }
        else
        {
            // try last line
            var lastLine = lines.LastOrDefault() ?? string.Empty;
            if (int.TryParse(lastLine, out var parsed)) totalDelay = parsed;
        }

        // Regex to find tuples like (imo, inUnload, endLoad) where imo may be quoted with single or double quotes or unquoted
        var tupleRegex = new Regex(@"\(\s*(?:'([^']*)'|""([^""]*)""|([^,()]+))\s*,\s*([0-9]+)\s*,\s*([0-9]+)\s*\)");
        var matches = tupleRegex.Matches(seqContent);
        if (matches.Count == 0)
        {
            result.Success = false;
            result.Message = "Prolog produced no valid sequence tuples.";
            return result;
        }

        var schedules = new List<DockingScheduleDTO>();
        var triplets = new List<DockingScheduleTripletDto>();
        int seqOrder = 1;
        foreach (Match m in matches)
        {
            if (!m.Success) continue;
            string imo = m.Groups[1].Success ? m.Groups[1].Value :
                m.Groups[2].Success ? m.Groups[2].Value : m.Groups[3].Value;
            if (string.IsNullOrWhiteSpace(imo)) continue;

            if (!int.TryParse(m.Groups[4].Value, out int inUnload)) inUnload = 0;
            if (!int.TryParse(m.Groups[5].Value, out int endLoad)) endLoad = 0;

            // Find matching fact for enrichment (by IMO)
            var fact = facts.FirstOrDefault(f => string.Equals(f.VesselImo, imo, StringComparison.OrdinalIgnoreCase));
            if (fact == null)
            {
                fact = new DockingScheduleDTO
                {
                    VesselImo = imo,
                    ExpectedArrivalHour = 0,
                    ExpectedDepartureHour = 0,
                    UnloadHours = 0,
                    LoadHours = 0
                };
            }

            // Build triplet
            var trip = new DockingScheduleTripletDto
            {
                VesselImo = imo,
                InUnload = inUnload,
                EndLoad = endLoad,
                EstimatedDeparture = endLoad,
                UnloadHours = fact.UnloadHours,
                LoadHours = fact.LoadHours
            };
            triplets.Add(trip);

            // Build schedule DTO per triplet (one item per tuple)
            var schedule = new DockingScheduleDTO
            {
                VesselImo = fact.VesselImo,
                ExpectedArrivalHour = fact.ExpectedArrivalHour,
                ActualArrivalHour = inUnload,
                ExpectedDepartureHour = fact.ExpectedDepartureHour,
                ActualDepartureHour = endLoad,
                UnloadHours = fact.UnloadHours,
                LoadHours = fact.LoadHours,
                DelayHours = Math.Max(0, inUnload - fact.ExpectedArrivalHour),
                SequenceOrder = seqOrder++
            };

            schedules.Add(schedule);
        }

        result.Schedules = schedules;
        result.SequenceTriplets = triplets;
        result.Success = true;
        result.Message = "Schedule computed successfully.";
        result.TotalDelay = totalDelay;

        return result;
    }
}
