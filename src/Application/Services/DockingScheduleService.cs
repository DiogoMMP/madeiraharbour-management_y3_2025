using System.Diagnostics;
using System.Text.RegularExpressions;
using DataModel.DTO;
using Domain.Model.VesselVisitNotification.ValueObjects;
using Microsoft.Extensions.Logging;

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
    // Added dependency
    private readonly VesselVisitNotificationService _vvnService;
    private readonly ILogger<DockingScheduleService> _logger;

    private static readonly SemaphoreSlim FileLock = new(1, 1);

    // Update Constructor to inject VesselVisitNotificationService and ILogger
    public DockingScheduleService(StaffService staffService, PhysicalResourceService physicalResourceService,
        DockService dockService, VesselVisitNotificationService vvnService, ILogger<DockingScheduleService> logger)
    {
        _staffService = staffService;
        _physicalResourceService = physicalResourceService;
        _dockService = dockService;
        _vvnService = vvnService;
        _logger = logger;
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
    /// Runs the docking schedule computation using the genetic algorithm Prolog predicate.
    /// This method calls start_analysis_genetic/6 with population size, max generations, and time limit parameters.
    /// Returns a MultiCraneScheduleResponseDto with the full Prolog analysis output.
    /// </summary>
    public async Task<MultiCraneScheduleResponseDto> RunScheduleGeneticAsync(string dockId, List<string>? staffIds, List<string>? craneIds,
        int popSize, int maxGen, double timeLimit, MultiCraneScheduleRequestDto request)
    {
        var response = new MultiCraneScheduleResponseDto();

        // Extract vessels from request
        var inputSchedules = request.Vessels;

        // Locate prolog file
        var plPath = FindPrologFile();
        if (plPath == null)
        {
            response.Success = false;
            response.Message = "DockingSchedule.pl not found in repository (searched upward from runtime directory).";
            return response;
        }

        try
        {
            var prologExe = "swipl";

            // Before running Prolog, update data.pl with provided vessel facts from the DTO list
            var dataPath = FindPrologDataFile();
            await UpdatePrologDataFileAsync(dataPath, inputSchedules);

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

            // Validate inputs
            if (string.IsNullOrWhiteSpace(dockId))
            {
                response.Success = false;
                response.Message = "dockId is required.";
                return response;
            }

            // Resolve staffIds: prefer query param, fallback to generating from availableStaffCount
            var resolvedStaffIds = staffIds ?? new List<string>();
            if (!resolvedStaffIds.Any() && request.AvailableStaffCount > 0)
            {
                // Generate placeholder staff IDs based on count
                for (int i = 1; i <= request.AvailableStaffCount; i++)
                {
                    resolvedStaffIds.Add($"s{i}");
                }
            }

            if (!resolvedStaffIds.Any())
            {
                response.Success = false;
                response.Message = "staffIds is required and must contain at least one staff id (provide via query or availableStaffCount).";
                return response;
            }

            // Resolve craneIds: prefer query param, fallback to generating from craneCount or Cranes list
            var resolvedCraneIds = craneIds ?? new List<string>();
            if (!resolvedCraneIds.Any())
            {
                if (request.Cranes != null && request.Cranes.Any())
                {
                    resolvedCraneIds = request.Cranes.Select(c => c.CraneId).ToList();
                }
                else if (request.CraneCount.HasValue && request.CraneCount.Value > 0)
                {
                    for (int i = 1; i <= request.CraneCount.Value; i++)
                    {
                        resolvedCraneIds.Add($"c{i}");
                    }
                }
            }

            if (!resolvedCraneIds.Any())
            {
                response.Success = false;
                response.Message = "craneIds is required and must contain at least one crane id (provide via query, craneCount, or cranes list).";
                return response;
            }

            // Validate staff existence (skip validation for placeholder IDs starting with 's')
            var missingStaff = new List<string>();
            foreach (var s in resolvedStaffIds)
            {
                // Skip validation for generated placeholder IDs
                if (s.StartsWith("s") && int.TryParse(s.Substring(1), out _))
                {
                    continue;
                }
                var st = await _staffService.GetByStaffIdAsync(s);
                if (st == null) missingStaff.Add(s);
            }

            if (missingStaff.Any())
            {
                response.Success = false;
                response.Message = "Missing staff ids: " + string.Join(',', missingStaff);
                return response;
            }

            // Validate cranes (skip validation for placeholder IDs starting with 'c')
            var missingCranes = new List<string>();
            foreach (var c in resolvedCraneIds)
            {
                // Skip validation for generated placeholder IDs
                if (c.StartsWith("c") && int.TryParse(c.Substring(1), out _))
                {
                    continue;
                }
                var (dto, _) = await _physicalResourceService.GetByIdAsync(c);
                if (dto == null) missingCranes.Add(c);
            }

            if (missingCranes.Any())
            {
                response.Success = false;
                response.Message = "Missing crane ids: " + string.Join(',', missingCranes);
                return response;
            }

            var dockForProlog = FormatIdentifierForProlog(dockId);
            var staffListForProlog = FormatIdentifierListForProlog(resolvedStaffIds);
            var craneListForProlog = FormatIdentifierListForProlog(resolvedCraneIds);

            // Call genetic algorithm predicate: start_analysis_genetic(Dock, StaffList, CraneList, PopSize, MaxGen, TimeLimit)
            var prologGoal =
                $"{dataLoadGoal}, start_analysis_genetic({dockForProlog},{staffListForProlog},{craneListForProlog},{popSize},{maxGen},{timeLimit})";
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
            // Ensure Prolog runs with the .pl file directory as working directory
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

                response.Success = process.ExitCode == 0;
                response.Message = response.Success
                    ? "Genetic algorithm scheduling completed."
                    : "Prolog executed with errors. See server logs for details.";

                // Default assignments
                response.AssignedDockId = dockId;
                response.AssignedStaffIds = resolvedStaffIds;
                response.AssignedCraneIds = resolvedCraneIds;

                var raw = !string.IsNullOrWhiteSpace(output) ? output : error;
                Console.WriteLine(raw);

                try
                {
                    // Parse "Melhor Atraso Total Encontrado" or "Atraso Total" from summary metrics
                    var totalDelayMatch = Regex.Match(raw, @"(?:Melhor Atraso Total Encontrado|Atraso Total \(horas\)\s*\|)\s*[:|]?\s*(\d+)", RegexOptions.IgnoreCase);
                    if (totalDelayMatch.Success && int.TryParse(totalDelayMatch.Groups[1].Value, out var parsedTotalDelay))
                    {
                        response.TotalDelayHours = parsedTotalDelay;
                    }
                    else
                    {
                        // Fallback: try to find "Atraso Total:" line
                        var altDelayMatch = Regex.Match(raw, @"Atraso Total:\s*(\d+)", RegexOptions.IgnoreCase);
                        if (altDelayMatch.Success && int.TryParse(altDelayMatch.Groups[1].Value, out var altDelay))
                        {
                            response.TotalDelayHours = altDelay;
                        }
                    }

                    // Parse per-vessel details from "Detalhes por navio" section
                    var vesselRegex = new Regex(@"(\S+):\s*TIn\s*=\s*(\d+),\s*TInActual\s*=\s*(\d+),\s*Tout\s*=\s*(\d+),\s*ToutActual\s*=\s*(\d+),\s*TUnload\s*=\s*(\d+),\s*TLoad\s*=\s*(\d+),\s*Delay\s*=\s*(\d+)", RegexOptions.IgnoreCase);
                    var vesselMatches = vesselRegex.Matches(raw);
                    var vesselInfo =
                        new Dictionary<string, (int TIn, int TInActual, int Tout, int ToutActual, int TUnload, int TLoad, int RawDelay)>();
                    foreach (Match m in vesselMatches)
                    {
                        if (!m.Success) continue;
                        var imo = m.Groups[1].Value.Trim();
                        int.TryParse(m.Groups[2].Value, out var tIn);
                        int.TryParse(m.Groups[3].Value, out var tInActual);
                        int.TryParse(m.Groups[4].Value, out var tout);
                        int.TryParse(m.Groups[5].Value, out var toutActual);
                        int.TryParse(m.Groups[6].Value, out var tunload);
                        int.TryParse(m.Groups[7].Value, out var tload);
                        int.TryParse(m.Groups[8].Value, out var rawDelay);
                        vesselInfo[imo] = (tIn, tInActual, tout, toutActual, tunload, tload, rawDelay);
                    }

                    // Parse crane timeline blocks (Portuguese format: "Grua X: (Trabalhou: Y h, Carga: Z%% das W h totais)")
                    var craneTimelineRegex = new Regex(@"Grua\s+(\d+):[\s\S]*?\(Trabalhou:\s*([0-9]+)\s*h,\s*Carga:\s*([0-9]+)%+[\s\S]*?\)[\s\S]*?Cronograma:\s*([\s\S]*?)(?=(?:\r?\n\s*Grua\s+\d+:)|(?:\r?\n---)|\z)", RegexOptions.IgnoreCase);
                    var craneTimelineMatches = craneTimelineRegex.Matches(raw);

                    var parsedAssignments = new List<CraneAssignmentDto>();
                    var orderedScheduleList = new List<DockingScheduleDTO>();
                    var parsedCraneUsages = new List<CraneUsageDto>();
                    
                    // Track crane assignments per vessel for building the schedule
                    var vesselToCraneMap = new Dictionary<string, string>();

                    foreach (Match cm in craneTimelineMatches)
                    {
                        if (!cm.Success) continue;
                        int.TryParse(cm.Groups[1].Value, out var craneIndex);
                        int.TryParse(cm.Groups[2].Value, out var workedHours);
                        int.TryParse(cm.Groups[3].Value, out var utilization);
                        var timelineBlock = cm.Groups[4].Value;

                        var craneId = craneIndex > 0 && craneIndex <= resolvedCraneIds.Count
                            ? resolvedCraneIds[craneIndex - 1]
                            : $"c{craneIndex}";

                        // Portuguese format: "[vessel das HX as HY]"
                        var vesselBlockRegex = new Regex(@"\[(\S+)\s+das\s+H(\d+)\s+as\s+H(\d+)\]", RegexOptions.IgnoreCase);
                        var vesselBlocks = vesselBlockRegex.Matches(timelineBlock);
                        var timeline = new List<string>();

                        foreach (Match vm in vesselBlocks)
                        {
                            if (!vm.Success) continue;
                            var vimo = vm.Groups[1].Value.Trim();
                            int.TryParse(vm.Groups[2].Value, out var hStart);
                            int.TryParse(vm.Groups[3].Value, out var hEnd);

                            timeline.Add($"[{vimo} das H{hStart} as H{hEnd}]");
                            
                            // Track which crane handles which vessel
                            vesselToCraneMap[vimo] = craneId;

                            // Get vessel info to populate unload/load times properly
                            int unloadHours = 0;
                            int delayHours = 0;
                            if (vesselInfo.ContainsKey(vimo))
                            {
                                var vInfo = vesselInfo[vimo];
                                unloadHours = vInfo.TUnload;
                                delayHours = vInfo.RawDelay;
                            }
                            
                            parsedAssignments.Add(new CraneAssignmentDto
                            {
                                VesselImo = vimo,
                                CraneId = craneId,
                                AssignedStartHour = hStart,
                                AssignedEndHour = hEnd,
                                UnloadStartHour = hStart,
                                UnloadEndHour = hStart + unloadHours,
                                LoadStartHour = hStart + unloadHours,
                                LoadEndHour = hEnd,
                                DelayHours = delayHours
                            });
                        }

                        parsedCraneUsages.Add(new CraneUsageDto
                        {
                            CraneId = craneId,
                            WorkedHours = workedHours,
                            UtilizationPercent = utilization,
                            Timeline = timeline
                        });
                    }

                    // Build ordered schedule list preserving order from vessel details
                    int sidx = 1;
                    foreach (var vInfo in vesselInfo)
                    {
                        var imo = vInfo.Key;
                        var info = vInfo.Value;
                        
                        // Get assigned crane(s) for this vessel
                        var assignedCranes = new List<string>();
                        if (vesselToCraneMap.ContainsKey(imo))
                        {
                            assignedCranes.Add(vesselToCraneMap[imo]);
                        }

                        orderedScheduleList.Add(new DockingScheduleDTO
                        {
                            VesselImo = imo,
                            ExpectedArrivalHour = info.TIn,
                            ActualArrivalHour = info.TInActual,
                            ExpectedDepartureHour = info.Tout,
                            ActualDepartureHour = info.ToutActual,
                            UnloadHours = info.TUnload,
                            LoadHours = info.TLoad,
                            DelayHours = info.RawDelay,
                            SequenceOrder = sidx++,
                            AssignedDockId = dockId,
                            AssignedStaffIds = resolvedStaffIds,
                            AssignedCraneIds = assignedCranes.Any() ? assignedCranes : new List<string>()
                        });
                    }

                    response.Assignments = parsedAssignments.OrderBy(a => a.AssignedStartHour).ThenBy(a => a.VesselImo).ToList();
                    response.OrderedSchedule = orderedScheduleList.OrderBy(o => o.SequenceOrder).ToList();
                    response.CraneUsages = parsedCraneUsages;
                    response.TotalCraneWorkedHours = response.CraneUsages.Sum(u => u.WorkedHours);
                    
                    // Parse summary metrics from "METRICAS DE RESUMO" table
                    int scheduledVessels = 0;
                    int unscheduledVessels = 0;
                    
                    // Try to parse "Navios Escalonados" (Num Navios Escalonados or similar)
                    var scheduledMatch = Regex.Match(raw, @"(?:Navios Escalonados|Num Navios Escalonados)\s*\|\s*(\d+)", RegexOptions.IgnoreCase);
                    if (scheduledMatch.Success && int.TryParse(scheduledMatch.Groups[1].Value, out var parsed))
                    {
                        scheduledVessels = parsed;
                    }
                    else
                    {
                        // Fallback: count vessels in ordered schedule
                        scheduledVessels = response.OrderedSchedule.Count;
                    }
                    
                    // Try to parse "Navios Não Agendados" (Navios Nao Agendados)
                    var unscheduledMatch = Regex.Match(raw, @"Navios N[aã]o Agendados\s*\|\s*(\d+)", RegexOptions.IgnoreCase);
                    if (unscheduledMatch.Success && int.TryParse(unscheduledMatch.Groups[1].Value, out var parsedUnsched))
                    {
                        unscheduledVessels = parsedUnsched;
                    }
                    
                    // Enhance the success message with scheduling metrics
                    if (response.Success && (scheduledVessels > 0 || unscheduledVessels > 0))
                    {
                        response.Message = $"Genetic algorithm scheduling completed. Scheduled: {scheduledVessels} vessel(s), Unscheduled: {unscheduledVessels} vessel(s).";
                    }
                }
                catch (Exception parseEx)
                {
                    Console.WriteLine($"Warning: failed to parse Prolog genetic algorithm output: {parseEx.Message}");
                    Console.WriteLine($"Stack trace: {parseEx.StackTrace}");
                }

                return response;
            }
        }
        catch (Exception ex)
        {
            response.Success = false;
            response.Message = $"Failed to run Prolog (genetic algorithm): {ex.Message}";
            Console.WriteLine($"RunScheduleGeneticAsync Prolog execution failed: {ex.Message}");
            return response;
        }
    }

    /// <summary>
    /// Runs the docking schedule computation using automatic algorithm selection.
    /// This method calls solve_with_best_algorithm/6 which selects the best algorithm based on problem scale:
    /// - Small instances (&lt;= 5 vessels): Brute Force (optimal)
    /// - Medium instances (6-10 vessels): Greedy heuristic
    /// - Large instances (&gt; 10 vessels): Genetic Algorithm
    /// Returns a MultiCraneScheduleResponseDto with the full Prolog analysis output.
    /// </summary>
    public async Task<MultiCraneScheduleResponseDto> RunScheduleAutoAsync(string dockId, List<string>? staffIds, List<string>? craneIds,
        int popSize, int maxGen, double timeLimit, MultiCraneScheduleRequestDto request)
    {
        var response = new MultiCraneScheduleResponseDto();

        // Extract vessels from request
        var inputSchedules = request.Vessels;

        // Locate prolog file
        var plPath = FindPrologFile();
        if (plPath == null)
        {
            response.Success = false;
            response.Message = "DockingSchedule.pl not found in repository (searched upward from runtime directory).";
            return response;
        }

        try
        {
            var prologExe = "swipl";

            // Before running Prolog, update data.pl with provided vessel facts from the DTO list
            var dataPath = FindPrologDataFile();
            await UpdatePrologDataFileAsync(dataPath, inputSchedules);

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

            // Validate inputs
            if (string.IsNullOrWhiteSpace(dockId))
            {
                response.Success = false;
                response.Message = "dockId is required.";
                return response;
            }

            // Resolve staffIds: prefer query param, fallback to generating from availableStaffCount
            var resolvedStaffIds = staffIds ?? new List<string>();
            if (!resolvedStaffIds.Any() && request.AvailableStaffCount > 0)
            {
                // Generate placeholder staff IDs based on count
                for (int i = 1; i <= request.AvailableStaffCount; i++)
                {
                    resolvedStaffIds.Add($"s{i}");
                }
            }

            if (!resolvedStaffIds.Any())
            {
                response.Success = false;
                response.Message = "staffIds is required and must contain at least one staff id (provide via query or availableStaffCount).";
                return response;
            }

            // Resolve craneIds: prefer query param, fallback to generating from craneCount or Cranes list
            var resolvedCraneIds = craneIds ?? new List<string>();
            if (!resolvedCraneIds.Any())
            {
                if (request.Cranes != null && request.Cranes.Any())
                {
                    resolvedCraneIds = request.Cranes.Select(c => c.CraneId).ToList();
                }
                else if (request.CraneCount.HasValue && request.CraneCount.Value > 0)
                {
                    for (int i = 1; i <= request.CraneCount.Value; i++)
                    {
                        resolvedCraneIds.Add($"c{i}");
                    }
                }
            }

            if (!resolvedCraneIds.Any())
            {
                response.Success = false;
                response.Message = "craneIds is required and must contain at least one crane id (provide via query, craneCount, or cranes list).";
                return response;
            }

            // Validate staff existence (skip validation for placeholder IDs starting with 's')
            var missingStaff = new List<string>();
            foreach (var s in resolvedStaffIds)
            {
                // Skip validation for generated placeholder IDs
                if (s.StartsWith("s") && int.TryParse(s.Substring(1), out _))
                {
                    continue;
                }
                var st = await _staffService.GetByStaffIdAsync(s);
                if (st == null) missingStaff.Add(s);
            }

            if (missingStaff.Any())
            {
                response.Success = false;
                response.Message = "Missing staff ids: " + string.Join(',', missingStaff);
                return response;
            }

            // Validate cranes (skip validation for placeholder IDs starting with 'c')
            var missingCranes = new List<string>();
            foreach (var c in resolvedCraneIds)
            {
                // Skip validation for generated placeholder IDs
                if (c.StartsWith("c") && int.TryParse(c.Substring(1), out _))
                {
                    continue;
                }
                var (dto, _) = await _physicalResourceService.GetByIdAsync(c);
                if (dto == null) missingCranes.Add(c);
            }

            if (missingCranes.Any())
            {
                response.Success = false;
                response.Message = "Missing crane ids: " + string.Join(',', missingCranes);
                return response;
            }

            var dockForProlog = FormatIdentifierForProlog(dockId);
            var staffListForProlog = FormatIdentifierListForProlog(resolvedStaffIds);
            var craneListForProlog = FormatIdentifierListForProlog(resolvedCraneIds);

            // Call automatic algorithm selection predicate: solve_with_best_algorithm(Dock, StaffList, CraneList, TimeLimit, PopSize, MaxGen)
            var prologGoal =
                $"{dataLoadGoal}, solve_with_best_algorithm({dockForProlog},{staffListForProlog},{craneListForProlog},{timeLimit},{popSize},{maxGen})";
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
            // Ensure Prolog runs with the .pl file directory as working directory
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

                response.Success = process.ExitCode == 0;
                response.Message = response.Success
                    ? "Automatic algorithm selection scheduling completed."
                    : "Prolog executed with errors. See server logs for details.";

                // Default assignments
                response.AssignedDockId = dockId;
                response.AssignedStaffIds = resolvedStaffIds;
                response.AssignedCraneIds = resolvedCraneIds;

                var raw = !string.IsNullOrWhiteSpace(output) ? output : error;
                Console.WriteLine(raw);

                try
                {
                    // Parse algorithm selection info from output
                    var algorithmMatch = Regex.Match(raw, @"Abordagem Selecionada:\s*([^\.]+)", RegexOptions.IgnoreCase);
                    string selectedAlgorithm = algorithmMatch.Success ? algorithmMatch.Groups[1].Value.Trim() : "Unknown";
                    
                    // Parse vessel count from output
                    var vesselCountMatch = Regex.Match(raw, @"Detetados\s*(\d+)\s*navios", RegexOptions.IgnoreCase);
                    int vesselCount = 0;
                    if (vesselCountMatch.Success && int.TryParse(vesselCountMatch.Groups[1].Value, out var parsedVesselCount))
                    {
                        vesselCount = parsedVesselCount;
                    }

                    // Parse "Melhor Atraso Total Encontrado" or "Atraso Total" from summary metrics
                    var totalDelayMatch = Regex.Match(raw, @"(?:Melhor Atraso Total Encontrado|Atraso Total \(horas\)\s*\|)\s*[:|]?\s*(\d+)", RegexOptions.IgnoreCase);
                    if (totalDelayMatch.Success && int.TryParse(totalDelayMatch.Groups[1].Value, out var parsedTotalDelay))
                    {
                        response.TotalDelayHours = parsedTotalDelay;
                    }
                    else
                    {
                        // Fallback: try to find "Atraso Total:" line
                        var altDelayMatch = Regex.Match(raw, @"Atraso Total:\s*(\d+)", RegexOptions.IgnoreCase);
                        if (altDelayMatch.Success && int.TryParse(altDelayMatch.Groups[1].Value, out var altDelay))
                        {
                            response.TotalDelayHours = altDelay;
                        }
                    }

                    // Parse per-vessel details from "Detalhes por navio" section
                    var vesselRegex = new Regex(@"(\S+):\s*TIn\s*=\s*(\d+),\s*TInActual\s*=\s*(\d+),\s*Tout\s*=\s*(\d+),\s*ToutActual\s*=\s*(\d+),\s*TUnload\s*=\s*(\d+),\s*TLoad\s*=\s*(\d+),\s*Delay\s*=\s*(\d+)", RegexOptions.IgnoreCase);
                    var vesselMatches = vesselRegex.Matches(raw);
                    var vesselInfo =
                        new Dictionary<string, (int TIn, int TInActual, int Tout, int ToutActual, int TUnload, int TLoad, int RawDelay)>();
                    foreach (Match m in vesselMatches)
                    {
                        if (!m.Success) continue;
                        var imo = m.Groups[1].Value.Trim();
                        int.TryParse(m.Groups[2].Value, out var tIn);
                        int.TryParse(m.Groups[3].Value, out var tInActual);
                        int.TryParse(m.Groups[4].Value, out var tout);
                        int.TryParse(m.Groups[5].Value, out var toutActual);
                        int.TryParse(m.Groups[6].Value, out var tunload);
                        int.TryParse(m.Groups[7].Value, out var tload);
                        int.TryParse(m.Groups[8].Value, out var rawDelay);
                        vesselInfo[imo] = (tIn, tInActual, tout, toutActual, tunload, tload, rawDelay);
                    }

                    // Parse crane timeline blocks (Portuguese format: "Grua X: (Trabalhou: Y h, Carga: Z%% das W h totais)")
                    var craneTimelineRegex = new Regex(@"Grua\s+(\d+):[\s\S]*?\(Trabalhou:\s*([0-9]+)\s*h,\s*Carga:\s*([0-9]+)%+[\s\S]*?\)[\s\S]*?Cronograma:\s*([\s\S]*?)(?=(?:\r?\n\s*Grua\s+\d+:)|(?:\r?\n---)|\z)", RegexOptions.IgnoreCase);
                    var craneTimelineMatches = craneTimelineRegex.Matches(raw);

                    var parsedAssignments = new List<CraneAssignmentDto>();
                    var orderedScheduleList = new List<DockingScheduleDTO>();
                    var parsedCraneUsages = new List<CraneUsageDto>();
                    
                    // Track crane assignments per vessel for building the schedule
                    var vesselToCraneMap = new Dictionary<string, string>();

                    foreach (Match cm in craneTimelineMatches)
                    {
                        if (!cm.Success) continue;
                        int.TryParse(cm.Groups[1].Value, out var craneIndex);
                        int.TryParse(cm.Groups[2].Value, out var workedHours);
                        int.TryParse(cm.Groups[3].Value, out var utilization);
                        var timelineBlock = cm.Groups[4].Value;

                        var craneId = craneIndex > 0 && craneIndex <= resolvedCraneIds.Count
                            ? resolvedCraneIds[craneIndex - 1]
                            : $"c{craneIndex}";

                        // Portuguese format: "[vessel das HX as HY]"
                        var vesselBlockRegex = new Regex(@"\[(\S+)\s+das\s+H(\d+)\s+as\s+H(\d+)\]", RegexOptions.IgnoreCase);
                        var vesselBlocks = vesselBlockRegex.Matches(timelineBlock);
                        var timeline = new List<string>();

                        foreach (Match vm in vesselBlocks)
                        {
                            if (!vm.Success) continue;
                            var vimo = vm.Groups[1].Value.Trim();
                            int.TryParse(vm.Groups[2].Value, out var hStart);
                            int.TryParse(vm.Groups[3].Value, out var hEnd);

                            timeline.Add($"[{vimo} das H{hStart} as H{hEnd}]");
                            
                            // Track which crane handles which vessel
                            vesselToCraneMap[vimo] = craneId;

                            // Get vessel info to populate unload/load times properly
                            int unloadHours = 0;
                            int delayHours = 0;
                            if (vesselInfo.ContainsKey(vimo))
                            {
                                var vInfo = vesselInfo[vimo];
                                unloadHours = vInfo.TUnload;
                                delayHours = vInfo.RawDelay;
                            }
                            
                            parsedAssignments.Add(new CraneAssignmentDto
                            {
                                VesselImo = vimo,
                                CraneId = craneId,
                                AssignedStartHour = hStart,
                                AssignedEndHour = hEnd,
                                UnloadStartHour = hStart,
                                UnloadEndHour = hStart + unloadHours,
                                LoadStartHour = hStart + unloadHours,
                                LoadEndHour = hEnd,
                                DelayHours = delayHours
                            });
                        }

                        parsedCraneUsages.Add(new CraneUsageDto
                        {
                            CraneId = craneId,
                            WorkedHours = workedHours,
                            UtilizationPercent = utilization,
                            Timeline = timeline
                        });
                    }

                    // Build ordered schedule list preserving order from vessel details
                    int sidx = 1;
                    foreach (var vInfo in vesselInfo)
                    {
                        var imo = vInfo.Key;
                        var info = vInfo.Value;
                        
                        // Get assigned crane(s) for this vessel
                        var assignedCranes = new List<string>();
                        if (vesselToCraneMap.ContainsKey(imo))
                        {
                            assignedCranes.Add(vesselToCraneMap[imo]);
                        }

                        orderedScheduleList.Add(new DockingScheduleDTO
                        {
                            VesselImo = imo,
                            ExpectedArrivalHour = info.TIn,
                            ActualArrivalHour = info.TInActual,
                            ExpectedDepartureHour = info.Tout,
                            ActualDepartureHour = info.ToutActual,
                            UnloadHours = info.TUnload,
                            LoadHours = info.TLoad,
                            DelayHours = info.RawDelay,
                            SequenceOrder = sidx++,
                            AssignedDockId = dockId,
                            AssignedStaffIds = resolvedStaffIds,
                            AssignedCraneIds = assignedCranes.Any() ? assignedCranes : new List<string>()
                        });
                    }

                    response.Assignments = parsedAssignments.OrderBy(a => a.AssignedStartHour).ThenBy(a => a.VesselImo).ToList();
                    response.OrderedSchedule = orderedScheduleList.OrderBy(o => o.SequenceOrder).ToList();
                    response.CraneUsages = parsedCraneUsages;
                    response.TotalCraneWorkedHours = response.CraneUsages.Sum(u => u.WorkedHours);
                    
                    // Parse summary metrics from "METRICAS DE RESUMO" table
                    int scheduledVessels = 0;
                    int unscheduledVessels = 0;
                    
                    // Try to parse "Navios Escalonados" (Num Navios Escalonados or similar)
                    var scheduledMatch = Regex.Match(raw, @"(?:Navios Escalonados|Num Navios Escalonados)\s*\|\s*(\d+)", RegexOptions.IgnoreCase);
                    if (scheduledMatch.Success && int.TryParse(scheduledMatch.Groups[1].Value, out var parsed))
                    {
                        scheduledVessels = parsed;
                    }
                    else
                    {
                        // Fallback: count vessels in ordered schedule
                        scheduledVessels = response.OrderedSchedule.Count;
                    }
                    
                    // Try to parse "Navios Não Agendados" (Navios Nao Agendados)
                    var unscheduledMatch = Regex.Match(raw, @"Navios N[aã]o Agendados\s*\|\s*(\d+)", RegexOptions.IgnoreCase);
                    if (unscheduledMatch.Success && int.TryParse(unscheduledMatch.Groups[1].Value, out var parsedUnsched))
                    {
                        unscheduledVessels = parsedUnsched;
                    }
                    
                    // Enhance the success message with scheduling metrics e algoritmo selecionado
                    if (response.Success)
                    {
                        response.Message = $"Automatic algorithm selection completed. Algorithm: {selectedAlgorithm}. Vessels analyzed: {vesselCount}. Scheduled: {scheduledVessels} vessel(s), Unscheduled: {unscheduledVessels} vessel(s).";
                    }
                }
                catch (Exception parseEx)
                {
                    Console.WriteLine($"Warning: failed to parse Prolog automatic algorithm output: {parseEx.Message}");
                    Console.WriteLine($"Stack trace: {parseEx.StackTrace}");
                }

                return response;
            }
        }
        catch (Exception ex)
        {
            response.Success = false;
            response.Message = $"Failed to run Prolog (automatic algorithm selection): {ex.Message}";
            Console.WriteLine($"RunScheduleAutoAsync Prolog execution failed: {ex.Message}");
            return response;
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
        List<string>? craneIds, string method,MultiCraneScheduleRequestDto request)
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
                response.Message =
                    "DockingSchedule.pl not found in repository (searched upward from runtime directory).";
                return response;
            }

            var prologExe = "swipl";
            string dataLoadGoal2 = !string.IsNullOrWhiteSpace(dataPath2)
                ? $"ensure_loaded('{dataPath2.Replace("\\", "/")}')"
                : "ensure_loaded('data.pl')";

            var dockForProlog2 = FormatIdentifierForProlog(dockId);
            var staffListForProlog2 = FormatIdentifierListForProlog(effectiveStaffIds);
            var craneListForProlog2 = FormatIdentifierListForProlog(effectiveCraneIds);

            string prologGoal2;
            if (method == "greedy")
            {
                Console.WriteLine("Running multi-crane scheduling using GREEDY method.");
                prologGoal2 =
                    $"{dataLoadGoal2}, start_analysis_greedy({dockForProlog2},{staffListForProlog2},{craneListForProlog2})";
            }
            else if (method == "bruteforce")
            {
                Console.WriteLine("Running multi-crane scheduling using BRUTEFORCE method.");
                prologGoal2 =
                    $"{dataLoadGoal2}, start_analysis_bruteforce({dockForProlog2},{staffListForProlog2},{craneListForProlog2})";
            }
            else
            {
                response.Success = false;
                response.Message = "Invalid method specified. Use 'greedy' or 'bruteforce'.";
                return response;
            }
            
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
                startInfo2.WorkingDirectory =
                    !string.IsNullOrWhiteSpace(plDir2) ? plDir2 : Directory.GetCurrentDirectory();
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

                // Always write raw Prolog output to the terminal for diagnostics
                var raw = !string.IsNullOrWhiteSpace(output) ? output : error;
                Console.WriteLine(raw);

                // Populate a compact message for the endpoint while parsing and filling structured fields
                response.Message = response.Success
                    ? "Multi-crane scheduling completed."
                    : "Prolog executed with errors. See server logs for details.";

                // Default assignments (will be replaced by parsed values when possible)
                response.AssignedDockId = dockId;
                response.AssignedStaffIds = effectiveStaffIds;
                response.AssignedCraneIds = effectiveCraneIds;

                try
                {
                    // Parse Assigned Dock / Staff / Cranes from Prolog output (first occurrences)
                    var assignedDockMatch = Regex.Match(raw, @"Assigned Dock:\s*(\S+)", RegexOptions.IgnoreCase);
                    if (assignedDockMatch.Success) response.AssignedDockId = assignedDockMatch.Groups[1].Value.Trim();

                    var assignedStaffMatch = Regex.Match(raw, @"Assigned Staff:\s*\[([^\]]*)\]", RegexOptions.IgnoreCase);
                    if (assignedStaffMatch.Success)
                    {
                        var staffContent = assignedStaffMatch.Groups[1].Value;
                        response.AssignedStaffIds = staffContent
                            .Split(new[] {','}, StringSplitOptions.RemoveEmptyEntries).Select(s => s.Trim(new[] {' ', '\'', '"'})).Where(s => s.Length > 0).ToList();
                    }

                    var assignedCranesMatch = Regex.Match(raw, @"Assigned Cranes:\s*\[([^\]]*)\]", RegexOptions.IgnoreCase);
                    if (assignedCranesMatch.Success)
                    {
                        var craneContent = assignedCranesMatch.Groups[1].Value;
                        response.AssignedCraneIds = craneContent.Split(new[] {','}, StringSplitOptions.RemoveEmptyEntries).Select(s => s.Trim(new[] {' ', '\'', '"'})).Where(s => s.Length > 0).ToList();
                    }

                    // Parse CENARIO 2 section to extract the multi-crane total delay and per-vessel details
                    var scenario2Index = raw.IndexOf("--- CENARIO 2", StringComparison.OrdinalIgnoreCase);
                    string scenario2Text = scenario2Index >= 0 ? raw.Substring(scenario2Index) : raw;

                    // Total delay for multi-crane (first Total delay after CENARIO 2)
                    var totalDelayMatch = Regex.Match(scenario2Text, @"Atraso Total:\s*(\d+)", RegexOptions.IgnoreCase);
                    if (totalDelayMatch.Success && int.TryParse(totalDelayMatch.Groups[1].Value, out var parsedTotalDelay))
                    {
                        response.TotalDelayHours = parsedTotalDelay;
                    }

                    // Match per-vessel details anywhere in the raw text; tolerate missing line breaks
                    var vesselRegex = new Regex(@"(\S+):\s*TIn\s*=\s*(\d+),\s*TInActual\s*=\s*(\d+),\s*Tout\s*=\s*(\d+),\s*ToutActual\s*=\s*(\d+),\s*TUnload\s*=\s*(\d+),\s*TLoad\s*=\s*(\d+),\s*Delay\s*=\s*(\d+)", RegexOptions.IgnoreCase);
                    var vesselMatches = vesselRegex.Matches(raw);
                    // store: TIn, TInActual, Tout, ToutActual, TUnload, TLoad, RawDelay
                    var vesselInfo =
                        new Dictionary<string, (int TIn, int TInActual, int Tout, int ToutActual, int TUnload, int TLoad, int RawDelay)>();
                    foreach (Match m in vesselMatches)
                    {
                        if (!m.Success) continue;
                        var imo = m.Groups[1].Value.Trim();
                        int.TryParse(m.Groups[2].Value, out var tIn);
                        int.TryParse(m.Groups[3].Value, out var tInActual);
                        int.TryParse(m.Groups[4].Value, out var tout);
                        int.TryParse(m.Groups[5].Value, out var toutActual);
                        int.TryParse(m.Groups[6].Value, out var tunload);
                        int.TryParse(m.Groups[7].Value, out var tload);
                        int.TryParse(m.Groups[8].Value, out var rawDelay);
                        vesselInfo[imo] = (tIn, tInActual, tout, toutActual, tunload, tload, rawDelay);
                    }

                    // Capturar blocos de gruas incluindo horas trabalhadas, carga e secção Cronograma.
                    // Formato português: "Grua X: (Trabalhou: Y h, Carga: Z%% das W h totais)"
                    var craneTimelineRegex = new Regex(@"Grua\s+(\d+):[\s\S]*?\(Trabalhou:\s*([0-9]+)\s*h,\s*Carga:\s*([0-9]+)%+[\s\S]*?\)[\s\S]*?Cronograma:\s*([\s\S]*?)(?=(?:\r?\n\s*Grua\s+\d+:)|(?:\r?\n---)|\z)", RegexOptions.IgnoreCase);
                    var craneTimelineMatches = craneTimelineRegex.Matches(scenario2Text);

                    var parsedAssignments = new List<CraneAssignmentDto>();
                    var orderedScheduleList = new List<DockingScheduleDTO>();
                    var parsedCraneUsages = new List<CraneUsageDto>();

                    // Fallback: se nenhum bloco de grua foi encontrado, procurar por linhas 'Cronograma:' e labels 'Grua N:' próximos
                    if (craneTimelineMatches.Count == 0)
                    {
                        // Encontrar todas as ocorrências de 'Cronograma:' e procurar para trás pelo 'Grua N:' mais próximo
                        var timelineRegex = new Regex(@"Cronograma:\s*((?:\[[^\]]+\]\s*)+)", RegexOptions.IgnoreCase);
                        var tlMatches = timelineRegex.Matches(scenario2Text);

                        int fallbackIndex = 0;
                        foreach (Match tlm in tlMatches)
                        {
                            var timelineBlock = tlm.Groups[1].Value;
                            // Tentar encontrar 'Grua N' antes deste bloco (até 200 chars antes)
                            var idx = tlm.Index;
                            var lookBackStart = Math.Max(0, idx - 200);
                            var context = scenario2Text.Substring(lookBackStart, Math.Min(200, idx - lookBackStart));
                            var craneLabelMatch = Regex.Match(context, @"Grua\s*(\d+)", RegexOptions.RightToLeft | RegexOptions.IgnoreCase);
                            int craneIndex = fallbackIndex + 1;
                            if (craneLabelMatch.Success &&
                                int.TryParse(craneLabelMatch.Groups[1].Value, out var parsedIndex))
                                craneIndex = parsedIndex;

                            // parse entries inside timelineBlock - Portuguese format
                            var shipEntryRegex2 = new Regex(@"\[(\S+)\s+das\s+H(\d+)\s+as\s+H(\d+)\]", RegexOptions.IgnoreCase);
                            var shipEntries2 = shipEntryRegex2.Matches(timelineBlock);
                            var timelineEntries = new List<string>();
                            int computedWorked = 0;
                            foreach (Match se in shipEntries2)
                            {
                                if (!se.Success) continue;
                                var imo = se.Groups[1].Value.Trim();
                                int.TryParse(se.Groups[2].Value, out var startHr);
                                int.TryParse(se.Groups[3].Value, out var endHr);
                                // Build a simple assignment using available vesselInfo or defaults
                                vesselInfo.TryGetValue(imo, out var vi);
                                var unload = vi.TUnload;
                                var assignedStart = startHr;
                                var assignedEnd = endHr;
                                var unloadStart = assignedStart;
                                var unloadEnd = Math.Min(unloadStart + unload, assignedEnd);
                                var loadStart = unloadEnd;
                                var ca = new CraneAssignmentDto
                                {
                                    CraneId = (effectiveCraneIds.Count > 0
                                        ? effectiveCraneIds[(craneIndex - 1) % effectiveCraneIds.Count]
                                        : $"Crane{craneIndex}"),
                                    VesselImo = imo,
                                    AssignedStartHour = assignedStart,
                                    UnloadStartHour = unloadStart,
                                    UnloadEndHour = unloadEnd,
                                    LoadStartHour = loadStart,
                                    LoadEndHour = assignedEnd,
                                    AssignedEndHour = assignedEnd,
                                    DelayHours = vi.RawDelay
                                };
                                parsedAssignments.Add(ca);
                                timelineEntries.Add($"[{imo} das H{startHr} as H{endHr}]");
                                computedWorked += Math.Max(0, endHr - startHr);
                            }

                            // build usage
                            var usage = new CraneUsageDto
                            {
                                CraneId = (effectiveCraneIds.Count > 0
                                    ? effectiveCraneIds[(craneIndex - 1) % effectiveCraneIds.Count]
                                    : $"Crane{craneIndex}"),
                                WorkedHours = computedWorked,
                                UtilizationPercent = 0,
                                Timeline = timelineEntries
                            };
                            parsedCraneUsages.Add(usage);
                            fallbackIndex++;
                        }
                    }

                    foreach (Match cm in craneTimelineMatches)
                    {
                        if (!cm.Success) continue;
                        if (!int.TryParse(cm.Groups[1].Value, out var craneIndex)) continue;
                        var workedHoursParsed = 0;
                        var utilizationParsed = 0;
                        // If regex captured worked/utilization groups (as per the pattern), use them
                        if (cm.Groups.Count >= 4)
                        {
                            int.TryParse(cm.Groups[2].Value, out workedHoursParsed);
                            int.TryParse(cm.Groups[3].Value, out utilizationParsed);
                        }

                        var timeline = cm.Groups[4].Value;

                        // Map timeline craneIndex (1-based) to provided effectiveCraneIds (preferred) or to parsed AssignedCraneIds as fallback.
                        string mappedCraneId;
                        if (effectiveCraneIds != null && craneIndex - 1 >= 0 &&
                            craneIndex - 1 < effectiveCraneIds.Count)
                            mappedCraneId = effectiveCraneIds[craneIndex - 1];
                        else if (response.AssignedCraneIds != null && craneIndex - 1 >= 0 &&
                                 craneIndex - 1 < response.AssignedCraneIds.Count)
                            mappedCraneId = response.AssignedCraneIds[craneIndex - 1];
                        else
                            mappedCraneId = $"Crane{craneIndex}";

                        var shipEntryRegex = new Regex(@"\[(\S+)\s+das\s+H(\d+)\s+as\s+H(\d+)\]", RegexOptions.IgnoreCase);
                        var shipEntries = shipEntryRegex.Matches(timeline);
                        var timelineEntries = new List<string>();
                        int computedWorked = 0;
                        foreach (Match se in shipEntries)
                        {
                            if (!se.Success) continue;
                            var imo = se.Groups[1].Value.Trim();
                            int.TryParse(se.Groups[2].Value, out var startHr);
                            int.TryParse(se.Groups[3].Value, out var endHr);

                            // Prefer vesselInfo for unload/load/delay; fallback to zeros
                            vesselInfo.TryGetValue(imo, out var vi);
                            var unload = vi.TUnload;
                            var rawDelay = vi.RawDelay;

                            // Compute delay as difference between planned Tout and actual ToutActual when possible

                            // Use Prolog timeline start/end as assigned times
                            var assignedStart = startHr;
                            var assignedEnd = endHr;

                            // Best-effort split: assume unload first then load, but clamp to assignedEnd
                            var unloadStart = assignedStart;
                            var unloadEnd = Math.Min(unloadStart + unload, assignedEnd);
                            var loadStart = unloadEnd;

                            var ca = new CraneAssignmentDto
                            {
                                CraneId = mappedCraneId,
                                VesselImo = imo,
                                AssignedStartHour = assignedStart,
                                UnloadStartHour = unloadStart,
                                UnloadEndHour = unloadEnd,
                                LoadStartHour = loadStart,
                                LoadEndHour = assignedEnd,
                                AssignedEndHour = assignedEnd,
                                DelayHours = rawDelay
                            };
                            parsedAssignments.Add(ca);
                            timelineEntries.Add($"[{imo} das H{startHr} as H{endHr}]");
                            computedWorked += Math.Max(0, endHr - startHr);
                        }

                        // Build CraneUsageDto for this crane
                        var usage = new CraneUsageDto
                        {
                            CraneId = mappedCraneId,
                            WorkedHours = workedHoursParsed > 0 ? workedHoursParsed : computedWorked,
                            UtilizationPercent = utilizationParsed,
                            Timeline = timelineEntries
                        };
                        parsedCraneUsages.Add(usage);
                    }

                    // If we parsed per-vessel info earlier, build ordered schedule from it. Otherwise fall back to assignment-based schedule.
                    if (vesselInfo.Any())
                    {
                        var vesselIdsOrdered =
                            vesselInfo.OrderBy(kv => kv.Value.TInActual).Select(kv => kv.Key).ToList();
                        int seq2 = 1;
                        foreach (var vid in vesselIdsOrdered)
                        {
                            vesselInfo.TryGetValue(vid, out var vi2);
                            var assignedCranesForVessel = parsedAssignments.Where(a => a.VesselImo == vid)
                                .Select(a => a.CraneId).Distinct().ToList();
                            var dto = new DockingScheduleDTO
                            {
                                VesselImo = vid,
                                ExpectedArrivalHour = vi2.TIn,
                                ActualArrivalHour = vi2.TInActual,
                                ExpectedDepartureHour = vi2.Tout,
                                ActualDepartureHour = vi2.ToutActual,
                                UnloadHours = vi2.TUnload,
                                LoadHours = vi2.TLoad,
                                // Use Prolog's final reported delay (RawDelay) to ensure consistency
                                DelayHours = vi2.RawDelay,
                                SequenceOrder = seq2++,
                                AssignedDockId = response.AssignedDockId,
                                AssignedCraneIds = assignedCranesForVessel,
                                AssignedStaffIds = response.AssignedStaffIds ?? new List<string>()
                            };
                            orderedScheduleList.Add(dto);
                        }
                    }
                    else
                    {
                        // Fallback: build ordered schedule from parsed assignments grouping by vessel and ordering by earliest start
                        var grouped = parsedAssignments.GroupBy(a => a.VesselImo).Select(g => new
                        {
                            Vessel = g.Key,
                            Start = g.Min(x => x.AssignedStartHour),
                            Unload = g.First().UnloadStartHour,
                            Load = g.First().LoadEndHour,
                            Delay = g.First().DelayHours
                        }).OrderBy(x => x.Start).ToList();
                        int seq3 = 1;
                        foreach (var it in grouped)
                        {
                            var dto = new DockingScheduleDTO
                            {
                                VesselImo = it.Vessel,
                                ExpectedArrivalHour = 0,
                                ActualArrivalHour = it.Start,
                                ExpectedDepartureHour = 0,
                                ActualDepartureHour = it.Load,
                                UnloadHours = it.Unload,
                                LoadHours = Math.Max(0, it.Load - it.Unload),
                                DelayHours = it.Delay,
                                SequenceOrder = seq3++,
                                AssignedDockId = response.AssignedDockId,
                                AssignedCraneIds = parsedAssignments.Where(a => a.VesselImo == it.Vessel)
                                    .Select(a => a.CraneId).Distinct().ToList(),
                                AssignedStaffIds = response.AssignedStaffIds ?? new List<string>()
                            };
                            orderedScheduleList.Add(dto);
                        }
                    }

                    // If Prolog printed assigned crane ids specifically in the multi-crane section we prefer those; otherwise derive from parsed usages or fall back
                    var parsedAssignedCranes = parsedCraneUsages.Select(u => u.CraneId).Where(s => !string.IsNullOrWhiteSpace(s)).Distinct().ToList();
                    if (parsedAssignedCranes.Any())
                    {
                        // prefer parsed crane usages
                        response.AssignedCraneIds = parsedAssignedCranes;
                    }
                    else
                    {
                        // If Prolog printed only the brute-force placeholder 'SingleCrane' prefer the effectiveCraneIds provided
                        if (response.AssignedCraneIds != null && response.AssignedCraneIds.Count == 1 && response
                                .AssignedCraneIds[0].Equals("SingleCrane", StringComparison.OrdinalIgnoreCase))
                        {
                            response.AssignedCraneIds = effectiveCraneIds!;
                        }
                        else if (effectiveCraneIds != null && effectiveCraneIds.Any())
                        {
                            response.AssignedCraneIds = effectiveCraneIds;
                        }
                    }

                    // If Prolog provided no parsed assignments, build a sensible fallback schedule using effectiveCraneIds
                    if (!parsedAssignments.Any())
                    {
                        var fallbackAssignments = new List<CraneAssignmentDto>();
                        var effectiveList = effectiveCraneIds;
                        var cranesCount = Math.Max(1, effectiveList!.Count);
                        var vesselsToUse = request.Vessels;
                        for (int i = 0; i < vesselsToUse.Count; i++)
                        {
                            var v = vesselsToUse[i];
                            var craneId = effectiveList[i % cranesCount];
                            var assignedStart = Math.Max(0, v.ExpectedArrivalHour);
                            var unload = Math.Max(0, v.UnloadHours);
                            var load = Math.Max(0, v.LoadHours);
                            var assignedEnd = assignedStart + unload + load;

                            fallbackAssignments.Add(new CraneAssignmentDto
                            {
                                CraneId = craneId,
                                VesselImo = v.VesselImo,
                                AssignedStartHour = assignedStart,
                                UnloadStartHour = assignedStart,
                                UnloadEndHour = assignedStart + unload,
                                LoadStartHour = assignedStart + unload,
                                LoadEndHour = assignedEnd,
                                AssignedEndHour = assignedEnd,
                                DelayHours = Math.Max(0, v.ActualDepartureHour - v.ExpectedDepartureHour)
                            });
                        }

                        parsedAssignments = fallbackAssignments;

                        // Also populate orderedScheduleList from request.Vessels
                        int sidx = 1;
                        foreach (var v in request.Vessels)
                        {
                            var dto = v;
                            dto.SequenceOrder = sidx++;
                            dto.AssignedDockId = response.AssignedDockId;
                            dto.AssignedCraneIds = new List<string>
                            {
                                parsedAssignments.FirstOrDefault(a => a.VesselImo == v.VesselImo)?.CraneId ??
                                (effectiveList.FirstOrDefault() ?? string.Empty)
                            };
                            orderedScheduleList.Add(dto);
                        }

                        // build crane usages from fallback assignments
                        var usages = parsedAssignments.GroupBy(a => a.CraneId).Select(g => new CraneUsageDto
                        {
                            CraneId = g.Key,
                            WorkedHours = g.Sum(x => Math.Max(0, x.AssignedEndHour - x.AssignedStartHour)),
                            UtilizationPercent = 0,
                            Timeline = g.Select(x => $"[{x.VesselImo} das H{x.AssignedStartHour} as H{x.AssignedEndHour}]").ToList()
                        }).ToList();
                        parsedCraneUsages = usages;
                    }

                    // Populate response fields
                    response.Assignments = parsedAssignments.OrderBy(a => a.AssignedStartHour).ToList();
                    response.OrderedSchedule = orderedScheduleList.OrderBy(o => o.SequenceOrder).ToList();
                    response.CraneUsages = parsedCraneUsages;
                    // Compute total crane worked hours
                    response.TotalCraneWorkedHours = response.CraneUsages.Sum(u => u.WorkedHours);
                }
                catch (Exception parseEx)
                {
                    Console.WriteLine($"Warning: failed to parse Prolog multi-crane output: {parseEx.Message}");
                }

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
    
    /// <summary>
    /// Runs the Multi-Dock Rebalancing logic (US 4.3.3).
    /// Generates a Prolog goal that distributes vessels across defined docks.
    /// </summary>
    public async Task<MultiDockResponseDto> RunMultiDockRebalanceAsync(MultiDockRequestDto request)
    {
        var response = new MultiDockResponseDto();

        // 1. Locate Prolog file using existing helper
        var plPath = FindPrologFile();
        if (plPath == null)
        {
            response.Success = false;
            response.Message = "DockingSchedule.pl not found.";
            return response;
        }

        try
        {
            // 2. Update data.pl with the incoming vessel list so Prolog has the facts
            var dataPath = FindPrologDataFile();
            await UpdatePrologDataFileAsync(dataPath, request.Vessels);
            
            // Handle path formatting for Prolog
            var dataLoadGoal = !string.IsNullOrWhiteSpace(dataPath)
                ? $"ensure_loaded('{dataPath.Replace("\\", "/")}')"
                : "ensure_loaded('data.pl')";

            // 3. Format the Docks List for Prolog
            // Expected Prolog format: [dock('ID', ['c1'], ['s1']), dock(...)]
            var dockTerms = request.Docks.Select(d => 
                $"dock({FormatIdentifierForProlog(d.DockId)}, {FormatIdentifierListForProlog(d.CraneIds)}, {FormatIdentifierListForProlog(d.StaffIds)})"
            );
            var docksPrologList = "[" + string.Join(",", dockTerms) + "]";

            // 4. Construct Goal: us_4_3_3_rebalance_optimized(DocksList, TimeLimit, PopSize, MaxGen)
            var prologGoal = $"{dataLoadGoal}, us_4_3_3_rebalance_optimized({docksPrologList}, {request.TimeLimit}, {request.PopSize}, {request.MaxGen})";
            var prologArgs = $"-q -s \"{plPath}\" -g \"{prologGoal}\" -t halt";

            // 5. Execute Process
            var sw = Stopwatch.StartNew();
            var startInfo = new ProcessStartInfo
            {
                FileName = "swipl",
                Arguments = prologArgs,
                RedirectStandardOutput = true,
                RedirectStandardError = true,
                UseShellExecute = false,
                CreateNoWindow = true,
                // Ensure working directory is set to handle relative paths
                WorkingDirectory = Path.GetDirectoryName(plPath) ?? Directory.GetCurrentDirectory()
            };

            using (var process = Process.Start(startInfo))
            {
                if (process == null) throw new InvalidOperationException("Failed to start Prolog process.");

                var output = await process.StandardOutput.ReadToEndAsync();
                var error = await process.StandardError.ReadToEndAsync();
                process.WaitForExit();
                sw.Stop();

                var rawOutput = !string.IsNullOrWhiteSpace(output) ? output : error;
                
                // Debug logging
                Console.WriteLine("--- Prolog Output ---");
                Console.WriteLine(rawOutput);

                if (process.ExitCode != 0)
                {
                    response.Success = false;
                    response.Message = "Prolog execution failed. Check console for stderr.";
                    return response;
                }

                // 6. Parse the specific US 4.3.3 text output
                response = ParseMultiDockOutput(rawOutput);
            }
        }
        catch (Exception ex)
        {
            response.Success = false;
            response.Message = $"Error running multi-dock rebalance: {ex.Message}";
        }

        return response;
    }

   /// <summary>
    /// Parses the text output defined in US 4.3.3 and maps it to standard DTOs.
    /// </summary>
    private MultiDockResponseDto ParseMultiDockOutput(string rawOutput)
    {
        var response = new MultiDockResponseDto { Success = true, Message = "Rebalancing completed." };
        
        try
        {
            // 1. Parse Global Metrics
            var timeMatch = Regex.Match(rawOutput, @"Tempo de computacao:\s*([\d\.]+)");
            if (timeMatch.Success && double.TryParse(timeMatch.Groups[1].Value, System.Globalization.NumberStyles.Any, System.Globalization.CultureInfo.InvariantCulture, out var t))
                response.TotalComputationTimeSeconds = t;

            var globalDelayMatch = Regex.Match(rawOutput, @"Atraso Global Total.*:\s*([\d\.]+)");
            if (globalDelayMatch.Success && double.TryParse(globalDelayMatch.Groups[1].Value, System.Globalization.NumberStyles.Any, System.Globalization.CultureInfo.InvariantCulture, out var gd))
                response.TotalGlobalDelayHours = gd;

            // 2. Parse Docks
            var dockBlocks = Regex.Split(rawOutput, @">>\s+CAIS").Skip(1).ToList();

            foreach (var block in dockBlocks)
            {
                var result = new DockResultDto();

                // Extract Dock ID
                var idMatch = Regex.Match(block, @"^\s*(\S+)");
                result.DockId = idMatch.Success ? idMatch.Groups[1].Value.Trim() : "Unknown";

                // Extract Method
                var methodMatch = Regex.Match(block, @"Metodo Otimizacao:\s*(\w+)");
                result.OptimizationMethod = methodMatch.Success ? methodMatch.Groups[1].Value : "Unknown";

                // Extract Active Resources & Utilization
                var resMatch = Regex.Match(block, @"RECURSOS ATIVOS:\s*(\d+)");
                if (resMatch.Success && int.TryParse(resMatch.Groups[1].Value, out var ar)) result.ActiveResources = ar;

                var utilMatch = Regex.Match(block, @"UTILIZACAO EFETIVA:\s*([\d\.]+)%");
                if (utilMatch.Success && double.TryParse(utilMatch.Groups[1].Value, System.Globalization.NumberStyles.Any, System.Globalization.CultureInfo.InvariantCulture, out var ut)) 
                    result.UtilizationPercentage = ut;

                var delayMatch = Regex.Match(block, @"Atraso Acumulado.*:\s*([\d\.]+)");
                if (delayMatch.Success && double.TryParse(delayMatch.Groups[1].Value, System.Globalization.NumberStyles.Any, System.Globalization.CultureInfo.InvariantCulture, out var ad)) 
                    result.AccumulatedDelay = ad;
                
                // Extract Unscheduled Vessels
                var unscheduledMatch = Regex.Match(block, @"NAVIOS NAO AGENDADOS.*:\s*\[([^\]]*)\]");
                if (unscheduledMatch.Success)
                {
                    var vContent = unscheduledMatch.Groups[1].Value;
                    if (!string.IsNullOrWhiteSpace(vContent))
                        result.UnscheduledVessels = vContent.Split(',').Select(v => v.Trim()).Where(x => !string.IsNullOrEmpty(x)).ToList();
                }

                // --- Parsing Timelines to build Assignments & Schedules ---

                // Try to parse the explicit crane list from the dock header, e.g. "(Gruas: [CR-001,CR-003] | Staff: [...])"
                var dockCraneIds = new List<string>();
                var dockCranesMatch = Regex.Match(block, @"Gruas:\s*\[([^\]]*)\]", RegexOptions.IgnoreCase);
                if (dockCranesMatch.Success)
                {
                    var content = dockCranesMatch.Groups[1].Value;
                    dockCraneIds = content.Split(new[] { ',' }, StringSplitOptions.RemoveEmptyEntries)
                        .Select(s => s.Trim().Trim('\'', '"')).Where(s => s.Length > 0).ToList();
                }

                var craneMatches = Regex.Matches(block, @"Grua\s+(\d+).*?Cronograma:\s*([^\r\n]+)", RegexOptions.Singleline | RegexOptions.IgnoreCase);
                if(craneMatches.Count == 0) 
                     craneMatches = Regex.Matches(block, @"Grua\s+(\d+).*?\n\s*Cronograma:\s*([^\r\n]+)", RegexOptions.Singleline | RegexOptions.IgnoreCase);

                foreach (Match cm in craneMatches)
                {
                    // parse crane index as number
                    if (!int.TryParse(cm.Groups[1].Value, out var craneIndex)) continue;
                    var timelineText = cm.Groups[2].Value;

                    // Map index (1-based) to provided dock crane IDs if available, otherwise fall back to a generated label
                    string mappedCraneId;
                    if (dockCraneIds != null && dockCraneIds.Count >= craneIndex)
                        mappedCraneId = dockCraneIds[craneIndex - 1];
                    else
                        mappedCraneId = $"Crane {craneIndex} ({result.DockId})";

                    // Build Usage DTO
                    var usage = new CraneUsageDto
                    {
                        CraneId = mappedCraneId,
                        Timeline = new List<string>()
                    };
                    
                    var workMatch = Regex.Match(cm.Value, @"Trabalhou:\s*(\d+)", RegexOptions.IgnoreCase);
                    if(workMatch.Success && int.TryParse(workMatch.Groups[1].Value, out var wh)) usage.WorkedHours = wh;

                    // Extract per-crane utilization if present (Carga: XX%)
                    var crateUtilMatch = Regex.Match(cm.Value, @"Carga:\s*([0-9]+)", RegexOptions.IgnoreCase);
                    if (crateUtilMatch.Success && int.TryParse(crateUtilMatch.Groups[1].Value, out var utilPct))
                        usage.UtilizationPercent = utilPct;

                    // Parse individual vessel assignments: [v_longo das H1 as H24]
                    var entries = Regex.Matches(timelineText, @"\[(\S+)\s+das\s+H(\d+)\s+as\s+H(\d+)\]");
                    
                    foreach (Match em in entries)
                    {
                        var vesselImo = em.Groups[1].Value;
                        int.TryParse(em.Groups[2].Value, out int startH);
                        int.TryParse(em.Groups[3].Value, out int endH);

                        usage.Timeline.Add(em.Groups[0].Value);

                        // 1. Create Assignment DTO
                        var assignment = new CraneAssignmentDto
                        {
                            CraneId = mappedCraneId,
                            VesselImo = vesselImo,
                            AssignedStartHour = startH,
                            AssignedEndHour = endH,
                            // Simplified for visualization (assuming full block is operation)
                            UnloadStartHour = startH,
                            LoadEndHour = endH 
                        };
                        response.Assignments.Add(assignment);

                        // 2. Create Schedule DTO (if not already added for this vessel)
                        // Note: In detailed logic, you might merge load/unload details from the Request DTO
                        var schedule = new DockingScheduleDTO
                        {
                            VesselImo = vesselImo,
                            AssignedDockId = result.DockId,
                            AssignedCraneIds = new List<string> { mappedCraneId },
                            ActualArrivalHour = startH,
                            ActualDepartureHour = endH,
                            SequenceOrder = response.OrderedSchedule.Count + 1
                        };
                        response.OrderedSchedule.Add(schedule);
                    }
                    
                    response.CraneUsages.Add(usage);
                    result.CraneSchedules.Add(usage);
                }

                response.DockResults.Add(result);
            }
            
            // Sort standard lists for consistency
            response.Assignments = response.Assignments.OrderBy(a => a.AssignedStartHour).ToList();
            response.OrderedSchedule = response.OrderedSchedule.OrderBy(s => s.ActualArrivalHour).ToList();
        }
        catch (Exception ex)
        {
            response.Success = false;
            response.Message = $"Parsing error: {ex.Message}";
        }

        return response;
    }
   
    /// <summary>
    /// Confirms the rebalancing proposal. Updates the assigned dock for each vessel and logs the action.
    /// US 4.3.3: Reassignments must be logged with timestamp, officer ID, and original/updated allocations.
    /// </summary>
    public async Task<bool> ConfirmRebalanceAsync(ConfirmRebalanceRequestDto request)
    {
        if (request == null || string.IsNullOrWhiteSpace(request.OfficerId) || request.Reassignments == null)
        {
            _logger.LogWarning("ConfirmRebalanceAsync called with invalid request");
            return false;
        }

        var failures = new List<string>();

        foreach (var item in request.Reassignments)
        {
            if (item == null || string.IsNullOrWhiteSpace(item.VesselVisitNotificationId) || string.IsNullOrWhiteSpace(item.NewDockId))
            {
                _logger.LogWarning("Skipping invalid reassignment entry: {@Item}", item);
                failures.Add(item?.VesselVisitNotificationId ?? "<missing-id>");
                continue;
            }

            // 1. Find the active VVN for this vessel (Assumed: Status = Approved)
            var vvn = await _vvnService.GetByVvnId(item.VesselVisitNotificationId);

            if (vvn == null)
            {
                _logger.LogWarning("VVN not found for id {VvnId}", item.VesselVisitNotificationId);
                failures.Add(item.VesselVisitNotificationId);
                continue;
            }

            var oldDock = vvn.AssignedDock;

            // Only proceed if the dock is actually changing
            if (string.Equals(oldDock, item.NewDockId, StringComparison.OrdinalIgnoreCase))
            {
                _logger.LogInformation("No-op reassignment for VVN {VvnId}: old and new dock are equal ({Dock})", item.VesselVisitNotificationId, oldDock);
                continue;
            }

            try
            {
                // 2. Update the VVN with the new dock
                vvn.AssignedDock = item.NewDockId;
                var errors = new List<string>();

                // We use the existing Update method which handles validation and persistence
                bool success = await _vvnService.Update(vvn.VesselVisitNotificationId, vvn, errors);

                if (success)
                {
                    // 3. Log the reassignment (Audit Trail)
                    await LogReassignmentAsync(request.OfficerId, item.VesselVisitNotificationId, oldDock, item.NewDockId);
                    _logger.LogInformation("Reassignment applied for VVN {VvnId}: {Old} -> {New} by officer {Officer}", item.VesselVisitNotificationId, oldDock ?? "Not Attributed", item.NewDockId, request.OfficerId);
                }
                else
                {
                    _logger.LogError("Failed to update VVN {VvnId}: {Errors}", vvn.VesselVisitNotificationId, string.Join(", ", errors));
                    failures.Add(vvn.VesselVisitNotificationId);
                }
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Exception while processing reassignment for VVN {VvnId}", item.VesselVisitNotificationId);
                failures.Add(item.VesselVisitNotificationId);
                // continue processing remaining items
            }
        }

        if (failures.Any())
        {
            _logger.LogWarning("ConfirmRebalanceAsync finished with failures: {Failures}", string.Join(',', failures));
            return false;
        }

        _logger.LogInformation("ConfirmRebalanceAsync completed successfully for officer {OfficerId} with {Count} reassignments", request.OfficerId, request.Reassignments.Count);
        return true;
    }

    /// <summary>
    /// Appends the reassignment action to an audit log file.
    /// </summary>
    private async Task LogReassignmentAsync(string officerId, string vvnID, string? oldDock, string newDock)
    {
        try
        {
            // Determine a safe base directory: prefer the Prolog file directory, fall back to AppContext.BaseDirectory then current directory
            var plPath = FindPrologFile();
            string baseDir;
            if (!string.IsNullOrWhiteSpace(plPath))
            {
                var dir = Path.GetDirectoryName(plPath);
                baseDir = !string.IsNullOrWhiteSpace(dir) ? dir! : (AppContext.BaseDirectory ?? Directory.GetCurrentDirectory());
            }
            else
            {
                baseDir = AppContext.BaseDirectory ?? Directory.GetCurrentDirectory();
            }

            var logsDirectory = Path.Combine(baseDir, "logs");

            // Ensure the logs directory exists (CreateDirectory is idempotent and safe)
            Directory.CreateDirectory(logsDirectory);

            var filePath = Path.Combine(logsDirectory, "reassignment_log.txt");

            var logEntry = $"{DateTime.UtcNow:yyyy-MM-dd HH:mm:ss} | Officer: {officerId} | VVN: {vvnID} | From: {oldDock ?? "Not Attributed"} -> {newDock}{Environment.NewLine}";

            await File.AppendAllTextAsync(filePath, logEntry);

            // Also write a short trace to the application logger so environments that don't inspect files still have the audit
            _logger.LogInformation("Reassignment logged to file {File}: {Entry}", filePath, logEntry.Trim());

            // For developer convenience, also write to current working directory logs if different
            try
            {
                var cwdLogs = Path.Combine(Directory.GetCurrentDirectory(), "logs");
                if (!string.Equals(Path.GetFullPath(cwdLogs), Path.GetFullPath(logsDirectory), StringComparison.OrdinalIgnoreCase))
                {
                    Directory.CreateDirectory(cwdLogs);
                    var cwdFile = Path.Combine(cwdLogs, "reassignment_log.txt");
                    await File.AppendAllTextAsync(cwdFile, logEntry);
                    _logger.LogInformation("Reassignment also written to working-dir log {File}", cwdFile);
                }
            }
            catch (Exception ex2)
            {
                _logger.LogDebug(ex2, "Failed to write copy of reassignment log to working directory logs");
            }
        }
        catch (Exception ex)
        {
            // Primary logging failed. Attempt a safe fallback to the system temp folder so we don't lose the audit info and no exception bubbles up.
            _logger.LogError(ex, "Primary reassignment logging failed for VVN {VvnId}", vvnID);
            try
            {
                var tempPath = Path.Combine(Path.GetTempPath(), "reassignment_log.txt");
                var fallbackEntry = $"{DateTime.UtcNow:yyyy-MM-dd HH:mm:ss} | Officer: {officerId ?? "Unknown"} | VVN: {vvnID} | From: {oldDock ?? "Not Attributed"} -> {newDock} | PrimaryLogError: {ex.Message}{Environment.NewLine}";
                await File.AppendAllTextAsync(tempPath, fallbackEntry);
                _logger.LogInformation("Reassignment fallback logged to temp file {File}", tempPath);
            }
            catch (Exception ex2)
            {
                // Last resort: write to console. Avoid throwing from the logging routine.
                _logger.LogCritical(ex2, "Failed to write reassignment fallback log for VVN {VvnId}", vvnID);
                Console.WriteLine($"Error while writing log (primary and fallback failed): {ex2}");
            }
        }
    }
}

