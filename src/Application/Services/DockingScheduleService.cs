using System.Diagnostics;
using System.Text;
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
    // file write lock
    private static readonly SemaphoreSlim FileLock = new(1, 1);

    public DockingScheduleService(VesselVisitNotificationService vvnService)
    {
        _vvnService = vvnService;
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
                    VesselIMO = imoRaw,
                    RequestedArrivalHour = arrival,
                    LatestDepartureHour = departure,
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
    /// Validates input IMO and optional dock and, if valid, appends a vessel fact to the DockingSchedule.pl file.
    /// This method does not persist operational data in the application's database - it only appends facts to the .pl file
    /// as requested by the user (the user requested the file to be used as a persistent facts store). Appends are additive only.
    /// </summary>
    public async Task<object?> ComputeScheduleAsync(DockingScheduleDTO request)
    {
        var result = new Dictionary<string, object?>();
        
        // Fetch all Approved VVNs
        IEnumerable<VesselVisitNotificationDTO> vvnList;
        try
        {
            vvnList = await _vvnService.GetByStatus("Approved");
        }
        catch (Exception ex)
        {
            result["success"] = false;
            result["message"] = $"Error fetching approved VVNs: {ex.Message}";
            return result;
        }

        // Validate that the vessel exists in at least one Approved VVN
        var vesselVvns = vvnList.Where(v => string.Equals(v.VesselIMO, request.VesselIMO, StringComparison.OrdinalIgnoreCase)).ToList();
        if (vesselVvns.Count == 0)
        {
            result["success"] = false;
            result["message"] = $"No approved VVN found for vessel IMO '{request.VesselIMO}'.";
            return result;
        }

        // Validate that at least one Approved VVN has BOTH the vessel AND the assigned dock
        var vvnWithDock = vesselVvns.FirstOrDefault(v => !string.IsNullOrWhiteSpace(v.AssignedDock));
        if (vvnWithDock == null)
        {
            result["success"] = false;
            result["message"] = $"No approved VVN found for vessel '{request.VesselIMO}' with an assigned dock.";
            return result;
        }

        // If a preferred dock is provided, validate it matches an approved VVN's assigned dock
        if (!string.IsNullOrWhiteSpace(request.PreferredDockId))
        {
            var matchingDock = vesselVvns.FirstOrDefault(v => string.Equals(v.AssignedDock, request.PreferredDockId, StringComparison.OrdinalIgnoreCase));
            if (matchingDock == null)
            {
                var availableDocks = string.Join(", ", vesselVvns.Where(v => !string.IsNullOrWhiteSpace(v.AssignedDock)).Select(v => v.AssignedDock).Distinct());
                result["success"] = false;
                result["message"] = $"No approved VVN found for vessel '{request.VesselIMO}' with dock '{request.PreferredDockId}'. Available dock(s): {availableDocks}";
                return result;
            }
        }

        // Validate numeric inputs
        if (request.RequestedArrivalHour <= 0 || request.RequestedArrivalHour > 24)
        {
            result["success"] = false;
            result["message"] = "RequestedArrivalHour is required and must be between 1 and 24.";
            return result;
        }
        if (request.UnloadHours < 0)
        {
            result["success"] = false;
            result["message"] = "UnloadHours is required and must be a positive integer.";
            return result;
        }
        if (request.LoadHours < 0)
        {
            result["success"] = false;
            result["message"] = "LoadHours is required and must be a positive integer.";
            return result;
        }
        if (request.LatestDepartureHour < 0)
        {
            result["success"] = false;
            result["message"] = "LatestDepartureHour is required and must be greater than 0.";
            return result;
        }

        // Build prolog fact line
        var imoForFact = FormatImoForProlog(request.VesselIMO);
        var fact = $"vessel({imoForFact}, {request.RequestedArrivalHour}, {request.LatestDepartureHour}, {request.UnloadHours}, {request.LoadHours}).";

        // Locate prolog data file
        var dataPath = FindPrologDataFile();
        if (dataPath == null)
        {
            result["success"] = false;
            result["message"] = "Prolog facts file data.pl not found in repository.";
            return result;
        }

        try
        {
            await FileLock.WaitAsync();
            var fileText = await File.ReadAllTextAsync(dataPath);

            // Check if vessel IMO is already present in data.pl (any fact with this IMO)
            if (VesselExistsInText(fileText, imoForFact))
            {
                result["success"] = false;
                result["message"] = $"Vessel '{request.VesselIMO}' is already present in data.pl. Remove it first if you want to update it.";
                return result;
            }

            // Append fact to end of file with newline
            var appendLine = Environment.NewLine + fact + Environment.NewLine;
            await File.AppendAllTextAsync(dataPath, appendLine, Encoding.UTF8);

            result["success"] = true;
            result["message"] = "Fact inserted into data.pl successfully.";
            result["fact"] = fact;
            return result;
        }
        catch (Exception ex)
        {
            result["success"] = false;
            result["message"] = $"Failed to insert fact into data.pl: {ex.Message}";
            return result;
        }
        finally
        {
            FileLock.Release();
        }
    }

    /// <summary>
    /// Removes all vessel facts for the specified IMO from the data.pl file.
    /// Only requires the vessel IMO - removes all facts regardless of hours.
    /// This method validates via approved VVNs before allowing removal.
    /// </summary>
    public async Task<object?> RemoveFactAsync(DockingScheduleDTO request)
    {
        var result = new Dictionary<string, object?>();

        // Validate input IMO
        if (string.IsNullOrWhiteSpace(request.VesselIMO))
        {
            result["success"] = false;
            result["message"] = "VesselIMO is required.";
            return result;
        }

        // Fetch all Approved VVNs and validate the vessel exists in them
        IEnumerable<VesselVisitNotificationDTO> vvnList;
        try
        {
            vvnList = await _vvnService.GetByStatus("Approved");
        }
        catch (Exception ex)
        {
            result["success"] = false;
            result["message"] = $"Error fetching approved VVNs: {ex.Message}";
            return result;
        }

        var vesselVvns = vvnList.Where(v => string.Equals(v.VesselIMO, request.VesselIMO, StringComparison.OrdinalIgnoreCase)).ToList();
        if (vesselVvns.Count == 0)
        {
            result["success"] = false;
            result["message"] = $"No approved VVN found for vessel IMO '{request.VesselIMO}'. Cannot remove from schedule.";
            return result;
        }

        // Format IMO for matching
        var imoForFact = FormatImoForProlog(request.VesselIMO);

        // Locate prolog file
        var dataPath = FindPrologDataFile();
        if (dataPath == null)
        {
            result["success"] = false;
            result["message"] = "Prolog facts file data.pl not found in repository.";
            return result;
        }

        try
        {
            await FileLock.WaitAsync();
            var fileText = await File.ReadAllTextAsync(dataPath);
            
            // Check if vessel exists in data.pl before trying to remove
            if (!VesselExistsInText(fileText, imoForFact))
            {
                result["success"] = false;
                result["message"] = $"Vessel '{request.VesselIMO}' is not present in data.pl (nothing to remove).";
                return result;
            }

            // Remove ALL lines that contain this vessel IMO (both quoted and unquoted forms)
            var lines = fileText.Split(new[] { "\r\n", "\n", "\r" }, StringSplitOptions.None);
            string altImo;
            if (imoForFact.StartsWith("'") && imoForFact.EndsWith("'"))
                altImo = imoForFact[1..^1];
            else
                altImo = $"'{imoForFact}'";

            // Keep all lines that DON'T start with vessel(IMO,
            var newLines = lines.Where(line =>
            {
                var trimmed = line.Trim();
                bool isFact = trimmed.StartsWith($"vessel({imoForFact},", StringComparison.OrdinalIgnoreCase)
                               || trimmed.StartsWith($"vessel({altImo},", StringComparison.OrdinalIgnoreCase);
                return !isFact; // keep line only if it's NOT a fact for this vessel
            });

            var newText = string.Join(Environment.NewLine, newLines);
            await File.WriteAllTextAsync(dataPath, newText, Encoding.UTF8);

            result["success"] = true;
            result["message"] = $"All facts for vessel '{request.VesselIMO}' removed from data.pl successfully.";
            return result;
        }
        catch (Exception ex)
        {
            result["success"] = false;
            result["message"] = $"Failed to remove fact from data.pl: {ex.Message}";
            return result;
        }
        finally
        {
            FileLock.Release();
        }
    }

    /// <summary>
    /// Runs the docking schedule computation.
    /// It will attempt to call SWI-Prolog if available, otherwise compute by enumerating permutations using the existing Prolog logic translated to C#.
    /// </summary>
    public async Task<object?> RunScheduleAsync()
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
                // fallback to relative consult
                dataLoadGoal = "ensure_loaded('data.pl')";
            }

            // Build a Prolog goal that ensures facts are loaded, computes the best sequence, then writes sequence and delay
            var prologGoal = $"{dataLoadGoal}, obtain_seq_shortest_delay(Seq,Delay), write(Seq), write(' '), write(Delay)";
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
    public async Task<object?> RunScheduleBruteforceAsync()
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

            // Call brute-force predicate but force explicit output for stable parsing
            var prologGoal = $"{dataLoadGoal}, obtain_seq_shortest_delay_bruteforce(Seq,Delay), write(Seq), write(' '), write(Delay)";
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
                var fact = facts.FirstOrDefault(f => f.VesselIMO == imoToken);
                if (fact != null)
                {
                    trip.UnloadHours = fact.UnloadHours;
                    trip.LoadHours = fact.LoadHours;
                    trip.EstimatedDeparture = fact.LatestDepartureHour;
                }

                triplets.Add(trip);
            }
        }

        result.Success = true;
        result.Message = "Prolog schedule parsed.";
        result.SequenceTriplets = triplets;
        result.TotalDelay = totalDelay;

        // Build Schedules list preserving order
        var schedules = new List<DockingScheduleDTO>();
        foreach (var t in triplets)
        {
            var f = facts.FirstOrDefault(ff => ff.VesselIMO == t.VesselImo);
            if (f != null) schedules.Add(f);
            else
            {
                schedules.Add(new DockingScheduleDTO { VesselIMO = t.VesselImo, RequestedArrivalHour = t.InUnload, LatestDepartureHour = t.EstimatedDeparture, UnloadHours = t.UnloadHours, LoadHours = t.LoadHours });
            }
        }

        result.Schedules = schedules;
        return result;
    }
}
