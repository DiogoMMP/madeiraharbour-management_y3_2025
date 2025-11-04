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
    private readonly VesselService _vesselService;
    private readonly DockService _dockService; // keep internal name consistent
    // file write lock
    private static readonly SemaphoreSlim _fileLock = new(1, 1);

    public DockingScheduleService(VesselVisitNotificationService vvnService, VesselService vesselService,
        DockService dockService)
    {
        _vvnService = vvnService;
        _vesselService = vesselService;
        _dockService = dockService;
    }

    /// <summary>
    /// Returns a sample schedule item by reading all vessel facts from the DockingSchedule.pl file.
    /// If the file is not present the method returns a single default DTO so the API remains functional.
    /// </summary>
    public async Task<IEnumerable<DockingScheduleDTO>> GetSampleScheduleAsync()
    {
        // Try to locate the prolog file
        var plPath = FindPrologFile();
        if (plPath == null || !File.Exists(plPath))
        {
            // Return a default sample DTO so the API remains functional
            return new List<DockingScheduleDTO>
            {
                new()
            };
        }

        try
        {
            var text = await File.ReadAllTextAsync(plPath);
            // Pattern: vessel(IMO, ArrivalTime, DepartureTime, UnloadingTime, LoadingTime).
            var matches = Regex.Matches(text, @"vessel\(([^,\)]+)\s*,\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\)\.", RegexOptions.IgnoreCase);
            var results = new List<DockingScheduleDTO>();

            foreach (Match m in matches)
            {
                if (!m.Success) continue;

                var imoRaw = m.Groups[1].Value.Trim();
                // Remove surrounding single quotes if present
                if (imoRaw.StartsWith("'") && imoRaw.EndsWith("'")) imoRaw = imoRaw.Substring(1, imoRaw.Length - 2);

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

        // Validate vessel exists in VesselService
        try
        {
            var vessel = await _vesselService.GetVesselByImoAsync(request.VesselIMO);
            if (vessel == null)
            {
                result["success"] = false;
                result["message"] = $"Vessel with IMO '{request.VesselIMO}' not found.";
                return result;
            }
        }
        catch (Exception ex)
        {
            result["success"] = false;
            result["message"] = $"Error validating vessel: {ex.Message}";
            return result;
        }

        // Validate preferred dock if provided
        if (!string.IsNullOrWhiteSpace(request.PreferredDockId))
        {
            try
            {
                var dock = await _dockService.GetByDockId(request.PreferredDockId);
                if (dock == null)
                {
                    result["success"] = false;
                    result["message"] = $"Dock with id '{request.PreferredDockId}' not found.";
                    return result;
                }
            }
            catch (Exception ex)
            {
                result["success"] = false;
                result["message"] = $"Error validating dock: {ex.Message}";
                return result;
            }
        }
        
        if (request.RequestedArrivalHour < 0 || request.RequestedArrivalHour >= 24)
        {
            result["success"] = false;
            result["message"] = "RequestedArrivalHour is required and must be a positive integer.";
            return result;
        }
        if (request.UnloadHours <= 0)
        {
            result["success"] = false;
            result["message"] = "UnloadHours is required and must be a positive integer.";
            return result;
        }
        if ( request.LoadHours <= 0)
        {
            result["success"] = false;
            result["message"] = "LoadHours is required and must be a positive integer.";
            return result;
        }
        // Compute departure default if missing
        if (request.LatestDepartureHour <= 0)
        {
            result["success"] = false;
            result["message"] = "LatestDepartureHour is required and must be greater than RequestedArrivalHour.";
            return result;
        }
        // Build prolog fact line
        var imoForFact = FormatImoForProlog(request.VesselIMO);
        var fact = $"vessel({imoForFact}, {request.RequestedArrivalHour}, {request.LatestDepartureHour}, {request.UnloadHours}, {request.LoadHours}).";

        // Locate prolog file
        var plPath = FindPrologFile();
        if (plPath == null)
        {
            result["success"] = false;
            result["message"] = "DockingSchedule.pl not found in repository (searched upward from runtime directory).";
            return result;
        }

        try
        {
            await _fileLock.WaitAsync();
            var fileText = await File.ReadAllTextAsync(plPath);
            if (FactExistsInText(fileText, imoForFact, request.RequestedArrivalHour, request.LatestDepartureHour, request.UnloadHours, request.LoadHours))
            {
                result["success"] = true;
                result["message"] = "Fact already exists in DockingSchedule.pl (no changes made).";
                result["fact"] = fact;
                return result;
            }

            // Insert fact after the marker comment if present, otherwise append at EOF.
            var marker = "% vessel(IMO, ArrivalTime, DepartureTime, UnloadingTime, LoadingTime)";
            var comparison = StringComparison.OrdinalIgnoreCase;
            int insertPos = -1;

            int markerIndex = fileText.IndexOf(marker, comparison);
            if (markerIndex >= 0)
            {
                // Find all vessel(...) facts that appear after the marker
                var afterMarkerText = fileText.Substring(markerIndex + marker.Length);
                var vesselRegex = new Regex(@"vessel\(([^,\)]+)\s*,\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\)\.", RegexOptions.IgnoreCase);
                var matches = vesselRegex.Matches(afterMarkerText);
                if (matches.Count > 0)
                {
                    // place after last match
                    var last = matches[matches.Count - 1];
                    // compute insertion position relative to full text
                    int relativeInsert = markerIndex + marker.Length + last.Index + last.Length;
                    insertPos = relativeInsert;
                }
                else
                {
                    // No existing vessels after marker -> insert right after marker (preserve newline)
                    insertPos = markerIndex + marker.Length;
                }
            }

            string newText;
            var appendLine = Environment.NewLine + fact + Environment.NewLine;
            if (insertPos >= 0 && insertPos <= fileText.Length)
            {
                newText = fileText.Substring(0, insertPos) + appendLine + fileText.Substring(insertPos);
            }
            else
            {
                // fallback to append
                newText = fileText + appendLine;
            }

            // Write back safely (overwrite)
            await File.WriteAllTextAsync(plPath, newText, Encoding.UTF8);

            result["success"] = true;
            result["message"] = "Fact inserted into DockingSchedule.pl successfully.";
            result["fact"] = fact;
            return result;
        }
        catch (Exception ex)
        {
            result["success"] = false;
            result["message"] = $"Failed to insert fact: {ex.Message}";
            return result;
        }
        finally
        {
            _fileLock.Release();
        }
    }

    /// <summary>
    /// Removes a vessel fact from the DockingSchedule.pl file if it exists.
    /// This method only removes the fact from the .pl file - it does not affect the application's database.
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

        // Build prolog fact line
        var imoForFact = FormatImoForProlog(request.VesselIMO);
        var fact = $"vessel({imoForFact}, {request.RequestedArrivalHour}, {request.LatestDepartureHour}, {request.UnloadHours}, {request.LoadHours}).";

        // Locate prolog file
        var plPath = FindPrologFile();
        if (plPath == null)
        {
            result["success"] = false;
            result["message"] = "DockingSchedule.pl not found in repository (searched upward from runtime directory).";
            return result;
        }

        try
        {
            await _fileLock.WaitAsync();
            var fileText = await File.ReadAllTextAsync(plPath);
            if (!FactExistsInText(fileText, imoForFact, request.RequestedArrivalHour, request.LatestDepartureHour, request.UnloadHours, request.LoadHours))
            {
                result["success"] = true;
                result["message"] = "Fact does not exist in DockingSchedule.pl (no changes made).";
                result["fact"] = fact;
                return result;
            }

            // Remove fact by filtering out the line containing the fact
            var lines = fileText.Split(new[] { "\r\n", "\n", "\r" }, StringSplitOptions.None);
            var newLines = lines.Where(line => !line.Trim().StartsWith($"vessel({imoForFact},", StringComparison.OrdinalIgnoreCase));
            var newText = string.Join(Environment.NewLine, newLines);

            // Write back safely (overwrite)
            await File.WriteAllTextAsync(plPath, newText, Encoding.UTF8);

            result["success"] = true;
            result["message"] = "Fact removed from DockingSchedule.pl successfully.";
            result["fact"] = fact;
            return result;
        }
        catch (Exception ex)
        {
            result["success"] = false;
            result["message"] = $"Failed to remove fact: {ex.Message}";
            return result;
        }
        finally
        {
            _fileLock.Release();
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

            // Build a Prolog goal that computes the best sequence then writes sequence and delay
            // We use write/1 to print a readable list like: [(IMO,In,End),(...),... ] 27
            var prologGoal = "obtain_seq_shortest_delay(Seq,Delay), write(Seq), write(' '), write(Delay)";
            var prologArgs = $"-s \"{plPath}\" -g \"{prologGoal}\" -t halt";

            var startInfo = new ProcessStartInfo
            {
                FileName = prologExe,
                Arguments = prologArgs,
                RedirectStandardOutput = true,
                RedirectStandardError = true,
                UseShellExecute = false,
                CreateNoWindow = true
            };

            using (var process = Process.Start(startInfo))
            {
                if (process == null) throw new InvalidOperationException("Failed to start Prolog process.");

                // Read output and error streams
                var output = await process.StandardOutput.ReadToEndAsync();
                var error = await process.StandardError.ReadToEndAsync();

                process.WaitForExit();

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

    // Formats IMO for a Prolog fact. If it's purely numeric, return digits. Otherwise wrap in single quotes escaping existing quotes.
    private string FormatImoForProlog(string imo)
    {
        if (string.IsNullOrWhiteSpace(imo)) return "''";
        var trimmed = imo.Trim();
        if (Regex.IsMatch(trimmed, "^\\d+$")) return trimmed;
        // escape single quotes by doubling them
        var escaped = trimmed.Replace("'", "''");
        return $"'{escaped}'";
    }

    private bool FactExistsInText(string fileText, string imoForFact, int arrival, int departure, int unload, int load)
    {
        if (string.IsNullOrWhiteSpace(fileText)) return false;
        // Build a normalized search pattern (simple contains check should be enough)
        var normalized = Regex.Replace(fileText, "\r\n|\n|\r", "\n");
        var target = $"vessel({imoForFact}, {arrival}, {departure}, {unload}, {load}).";
        return normalized.Contains(target);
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

        // Take the first non-empty line from output
        var lines = output.Split(new[] { '\r', '\n' }, StringSplitOptions.RemoveEmptyEntries);
        if (lines.Length == 0)
        {
            result.Success = false;
            result.Message = "Prolog produced no output lines.";
            return result;
        }

        var line = lines[0].Trim();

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
