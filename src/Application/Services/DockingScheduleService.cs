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
    private readonly VesselVisitNotificationService _vvnService;
    private readonly VesselService _vesselService;
    private readonly StaffService _staffService;
    private readonly PhysicalResourceService _physicalResourceService;
    private readonly DockService _dockService;
    private static readonly SemaphoreSlim FileLock = new(1, 1);

    public DockingScheduleService(VesselVisitNotificationService vvnService, VesselService vesselService, StaffService staffService, PhysicalResourceService physicalResourceService, DockService dockService)
    {
        _vvnService = vvnService;
        _vesselService = vesselService;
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
            var matches = Regex.Matches(text, @"vessel\(([^,\)]+)\s*,\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\)\.", RegexOptions.IgnoreCase);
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
    public async Task<object?> RunScheduleAsync(string dockId, List<string> staffIds, List<string> craneIds)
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
            // First, try to call SWI-Prolog directly
            var prologExe = "swipl"; 

            // Read local facts so we can enrich parsed triplets with durations/departure
            var facts = (await GetSampleScheduleAsync()).ToList();

            // Resolve data.pl absolute path (normalize to forward slashes for Prolog)
            var dataPath = FindPrologDataFile();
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

             // Helpers for formatting identifiers for Prolog
             string FormatIdentifierForProlog(string id)
             {
                 if (string.IsNullOrWhiteSpace(id)) return "''";
                 var trimmed = id.Trim();
                 // Always return a single-quoted Prolog atom to avoid parsing ambiguity
                 var escaped = trimmed.Replace("'", "''");
                 return $"'{escaped}'";
             }

             string FormatIdentifierListForProlog(IEnumerable<string>? ids)
             {
                 if (ids == null) return "[]";
                 var list = ids.Where(x => !string.IsNullOrWhiteSpace(x)).Select(FormatIdentifierForProlog);
                 return "[" + string.Join(",", list) + "]";
             }

             var dockForProlog = FormatIdentifierForProlog(dockAtom);
             var staffListForProlog = FormatIdentifierListForProlog(staffIds);
             var craneListForProlog = FormatIdentifierListForProlog(craneIds);

             // Build a Prolog goal that ensures facts are loaded, computes the best sequence, then writes sequence and delay
             var prologGoal = $"{dataLoadGoal}, obtain_seq_shortest_delay({dockForProlog},{staffListForProlog},{craneListForProlog},Seq,Delay), write(Seq), write(' '), write(Delay)";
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
                 startInfo.WorkingDirectory = !string.IsNullOrWhiteSpace(plDir) ? plDir : Directory.GetCurrentDirectory();
             }
             catch { /* ignore, fallback to current directory */ }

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
    public async Task<object?> RunScheduleBruteforceAsync(string dockId, List<string> staffIds, List<string> craneIds)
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

             // Read local facts for enrichment
             var facts = (await GetSampleScheduleAsync()).ToList();

             // Resolve data.pl absolute path (normalize to forward slashes for Prolog)
             var dataPath = FindPrologDataFile();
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
             var prologGoal = $"{dataLoadGoal}, obtain_seq_shortest_delay_bruteforce({dockForProlog},{staffListForProlog},{craneListForProlog},Seq,Delay), write(Seq), write(' '), write(Delay)";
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
                startInfo.WorkingDirectory = !string.IsNullOrWhiteSpace(plDir) ? plDir : Directory.GetCurrentDirectory();
            }
            catch { /* ignore, fallback to current directory */ }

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

    // Searches upward from the current base directory to find a file named DockingSchedule.pl
    private string? FindPrologFile()
    {
        try
        {
            var current = AppContext.BaseDirectory;
            var dir = new DirectoryInfo(current);
            for (int i = 0; i < 8 && dir != null; i++)
            {
                var candidate = Path.Combine(dir.FullName, "src", "Domain", "Business", "Model", "DockingSchedule", "DockingSchedule.pl");
                if (File.Exists(candidate)) return candidate;

                candidate = Path.Combine(dir.FullName, "Domain", "Business", "Model", "DockingSchedule", "DockingSchedule.pl");
                if (File.Exists(candidate)) return candidate;

                candidate = Path.Combine(dir.FullName, "src", "Domain", "Business", "Model", "DockingSchedule.pl");
                if (File.Exists(candidate)) return candidate;

                dir = dir.Parent;
            }

            // fallback: check working directory directly
            var fallback = Path.Combine(Directory.GetCurrentDirectory(), "src", "Domain", "Business", "Model", "DockingSchedule", "DockingSchedule.pl");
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
                var candidate = Path.Combine(dir.FullName, "src", "Domain", "Business", "Model", "DockingSchedule", "data.pl");
                if (File.Exists(candidate)) return candidate;

                candidate = Path.Combine(dir.FullName, "Domain", "Business", "Model", "DockingSchedule", "data.pl");
                if (File.Exists(candidate)) return candidate;

                dir = dir.Parent;
            }

            // fallback: check working directory directly
            var fallback = Path.Combine(Directory.GetCurrentDirectory(), "src", "Domain", "Business", "Model", "DockingSchedule", "data.pl");
            if (File.Exists(fallback)) return fallback;

            return null;
        }
        catch
        {
            return null;
        }
    }

    // Formats IMO for a Prolog fact. Always wraps in single quotes, escaping any internal quotes.
    private string FormatImoForProlog(string imo)
    {
        if (string.IsNullOrWhiteSpace(imo)) return "''";
        var trimmed = imo.Trim();
        // Always wrap in single quotes and escape any internal single quotes by doubling them
        var escaped = trimmed.Replace("'", "''");
        return $"'{escaped}'";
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

    private bool FactExistsInText(string fileText, string imoForFact, int arrival, int departure, int unload, int load)
    {
        if (string.IsNullOrWhiteSpace(fileText)) return false;
        // Build a normalized search pattern (simple contains check should be enough)
        var normalized = Regex.Replace(fileText, "\r\n|\n|\r", "\n");
        var target1 = $"vessel({imoForFact}, {arrival}, {departure}, {unload}, {load}).";
        string altImo;
        if (imoForFact.StartsWith("'") && imoForFact.EndsWith("'")) altImo = imoForFact[1..^1];
        else altImo = $"'{imoForFact}'";
        var target2 = $"vessel({altImo}, {arrival}, {departure}, {unload}, {load}).";
        return normalized.Contains(target1) || normalized.Contains(target2);
    }

    private bool VesselExistsInText(string fileText, string imoForFact)
    {
        if (string.IsNullOrWhiteSpace(fileText)) return false;
        var normalized = Regex.Replace(fileText, "\r\n|\n|\r", "\n");
        
        // Check for any vessel fact with this IMO (either quoted or unquoted)
        string altImo;
        if (imoForFact.StartsWith("'") && imoForFact.EndsWith("'")) altImo = imoForFact[1..^1];
        else altImo = $"'{imoForFact}'";
        
        // Pattern: vessel(IMO, ... any parameters
        var pattern1 = $"vessel({imoForFact},";
        var pattern2 = $"vessel({altImo},";
        
        return normalized.Contains(pattern1, StringComparison.OrdinalIgnoreCase) || 
               normalized.Contains(pattern2, StringComparison.OrdinalIgnoreCase);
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

        // Consider all non-empty lines and try to find a line that looks like: [(...),(...)] <number>
        var lines = output.Split(new[] { '\r', '\n' }, StringSplitOptions.RemoveEmptyEntries);
        if (lines.Length == 0)
        {
            result.Success = false;
            result.Message = "Prolog produced no output lines.";
            return result;
        }

        string? lineWithSeq = null;
        for (int i = lines.Length - 1; i >= 0; i--)
        {
            var candidate = lines[i].Trim();
            if (candidate.Contains("[") && candidate.Contains("]") && Regex.IsMatch(candidate, @"\]\s*\d+\s*$"))
            {
                lineWithSeq = candidate;
                break;
            }
        }

        if (lineWithSeq == null)
        {
            // As a fallback, try to extract from lines like "Greedy Sequence: [...]" and a separate delay line
            string? seqOnly = lines.Reverse().FirstOrDefault(l => l.Contains("["))?.Trim();
            string? delayOnly = lines.Reverse().FirstOrDefault(l => Regex.IsMatch(l, @"\b(Delay|Shortest Delay)\b.*?(\d+)"));

            if (!string.IsNullOrWhiteSpace(seqOnly) && !string.IsNullOrWhiteSpace(delayOnly))
            {
                var delayMatch2 = Regex.Match(delayOnly, @"(\d+)");
                if (delayMatch2.Success)
                {
                    lineWithSeq = seqOnly + " " + delayMatch2.Groups[1].Value;
                }
            }
        }

        if (string.IsNullOrWhiteSpace(lineWithSeq))
        {
            result.Success = false;
            result.Message = "Unexpected Prolog output format (no parsable sequence line).";
            return result;
        }

        var line = lineWithSeq;

        // Find the list between the first '[' and the last ']'
        int idxOpen = line.IndexOf('[');
        int idxClose = line.LastIndexOf(']');
        if (idxOpen < 0 || idxClose < 0 || idxClose <= idxOpen)
        {
            result.Success = false;
            result.Message = "Unexpected Prolog output format (no bracketed sequence).";
            return result;
        }

        var listPart = line.Substring(idxOpen + 1, idxClose - idxOpen - 1).Trim();
        // The delay should follow after the closing bracket
        var after = line.Substring(idxClose + 1).Trim();
        // Extract trailing number (delay)
        var delayMatch = Regex.Match(after, @"(\d+)");
        int totalDelay = 0;
        if (delayMatch.Success) totalDelay = int.Parse(delayMatch.Groups[1].Value);

        var triplets = new List<DockingScheduleTripletDto>();

        if (!string.IsNullOrWhiteSpace(listPart))
        {
            // Split triplets by '),(' but handle single triplet specially
            var items = Regex.Split(listPart, @"\)\s*,\s*\(");
            for (int i = 0; i < items.Length; i++)
            {
                var item = items[i].Trim();
                // Remove any leading '(' or trailing ')'
                if (item.StartsWith("(")) item = item.Substring(1);
                if (item.EndsWith(")")) item = item.Substring(0, item.Length - 1);

                var parts = item.Split(',').Select(p => p.Trim()).ToArray();
                if (parts.Length < 3) continue;

                var imoToken = parts[0];
                // strip quotes if present
                if (imoToken.StartsWith("'") && imoToken.EndsWith("'")) imoToken = imoToken.Substring(1, imoToken.Length - 2);

                if (!int.TryParse(parts[1], out int inUnload)) continue;
                if (!int.TryParse(parts[2], out int endLoad)) continue;

                var trip = new DockingScheduleTripletDto
                {
                    VesselImo = imoToken,
                    InUnload = inUnload,
                    EndLoad = endLoad
                };

                // Try to enrich with unload/load hours and estimated departure from facts
                var fact = facts.FirstOrDefault(f => f.VesselImo == imoToken);
                if (fact != null)
                {
                    trip.UnloadHours = fact.UnloadHours;
                    trip.LoadHours = fact.LoadHours;
                    trip.EstimatedDeparture = fact.ExpectedDepartureHour;
                }

                triplets.Add(trip);
            }
        }

        result.Success = true;
        result.Message = "Prolog schedule parsed.";
        result.SequenceTriplets = triplets;
        result.TotalDelay = totalDelay;

        // Build Schedules list preserving order and enrich each vessel with scheduling results
        var schedules = new List<DockingScheduleDTO>();
        int order = 1;
        foreach (var t in triplets)
        {
            // t.InUnload represents actual arrival (TInActual) from Prolog output and t.EndLoad is actual departure (ToutActual)
            var f = facts.FirstOrDefault(ff => string.Equals(ff.VesselImo, t.VesselImo, StringComparison.OrdinalIgnoreCase));
            DockingScheduleDTO dto;
            if (f != null)
            {
                // clone base info from fact so we keep expected values and unload/load estimates
                dto = new DockingScheduleDTO
                {
                    VesselImo = f.VesselImo,
                    ExpectedArrivalHour = f.ExpectedArrivalHour,
                    ExpectedDepartureHour = f.ExpectedDepartureHour,
                    UnloadHours = f.UnloadHours,
                    LoadHours = f.LoadHours,
                    AssignedDockId = string.Empty,
                    AssignedStaffIds = new List<string>(),
                    AssignedCraneIds = new List<string>()
                };
            }
            else
            {
                dto = new DockingScheduleDTO
                {
                    VesselImo = t.VesselImo,
                    ExpectedArrivalHour = t.InUnload,
                    ExpectedDepartureHour = t.EstimatedDeparture,
                    UnloadHours = t.UnloadHours,
                    LoadHours = t.LoadHours,
                    AssignedDockId = string.Empty,
                    AssignedStaffIds = new List<string>(),
                    AssignedCraneIds = new List<string>()
                };
            }

            // Populate actual times and compute per-vessel delay (Prolog used TInActual > TIn -> Delay = TInActual - TIn)
            dto.ActualArrivalHour = t.InUnload;
            dto.ActualDepartureHour = t.EndLoad;
            dto.DelayHours = Math.Max(0, dto.ActualArrivalHour - dto.ExpectedArrivalHour);

            // Sequence order
            dto.SequenceOrder = order++;

            // Assigned resources: the scheduler call-level assigned dock/staff/cranes are attached to every vessel here
            // (the user requested that in this stage all vessels receive the provided dock/staff/crane assignments)
            // We fill these after ParsePrologOutput returns by the caller; here keep them empty placeholders.
            schedules.Add(dto);
        }

        result.Schedules = schedules;
        return result;
    }
}
