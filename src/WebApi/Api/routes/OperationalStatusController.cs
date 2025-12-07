using System.Text.RegularExpressions;
using System.Text.Json;
using System.Text.Json.Nodes;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Api.routes;

/// <summary>
/// Controller for managing and retrieving operational status data of the port.
/// </summary>
[ApiController]
[Route("api/[controller]")]
[Authorize(Roles = "Admin, LogisticsOperator, PortAuthority, ShippingAgentRepresentative")]
public class OperationalStatusController : ControllerBase
{
    private readonly IHostEnvironment _env;

    /// <summary>
    /// Initializes a new instance of the <see cref="OperationalStatusController"/> class.
    /// </summary>
    public OperationalStatusController(IHostEnvironment env)
    {
        _env = env ?? throw new ArgumentNullException(nameof(env));
    }

    // GET api/operationalstatus/name
    // Returns the current operational status of the port
    [HttpGet("{layoutName}")]
    public IActionResult GetAvailableOperationalStatus(string layoutName)
    {
        var candidates = new[]
        {
            Path.GetFullPath(Path.Combine(_env.ContentRootPath, "..", "..", "data")),
            Path.GetFullPath(Path.Combine(_env.ContentRootPath, "..", "data")),
            Path.GetFullPath(Path.Combine(_env.ContentRootPath, "data"))
        };
        var dataDir = candidates.FirstOrDefault(Directory.Exists);
        if (dataDir == null)
            return Ok(new List<string>()); // empty list instead of 404

        var layout = string.Empty;
        if (!string.IsNullOrWhiteSpace(layoutName))
        {
            var m = Regex.Match(layoutName.Trim(), @"([A-Za-z])\s*$");
            if (m.Success)
                layout = m.Groups[1].Value;
        }

        var searchPattern = $"operational_status_{layout}*.json";
        var files = Directory.EnumerateFiles(dataDir, searchPattern)
            .Select(f => Path.GetFileNameWithoutExtension(f))
            .OrderBy(n => n)
            .ToList();

        // For each file, try to read the top-level "name" property from the JSON and include it in the response
        var results = new List<object>();
        foreach (var fileName in files)
        {
            var filePath = Path.Combine(dataDir, fileName + ".json");
            string displayName = string.Empty;
            try
            {
                var json = System.IO.File.ReadAllText(filePath);
                var cleaned = Regex.Replace(json, @"//.*(?=\r?$)", string.Empty, RegexOptions.Multiline);
                cleaned = Regex.Replace(cleaned, @"/\*.*?\*/", string.Empty, RegexOptions.Singleline);
                cleaned = Regex.Replace(cleaned, @",\s*(?=[}\]])", string.Empty);

                var root = JsonNode.Parse(cleaned);
                if (root is JsonObject rootObj && rootObj["name"] != null)
                {
                    var nameNode = rootObj["name"]!;
                    if (nameNode is JsonValue jv)
                        displayName = jv.GetValue<string>();
                    else
                        displayName = nameNode.ToJsonString().Trim('"');
                }
            }
            catch
            {
                // ignore per-file errors and leave displayName empty
            }

            results.Add(new { file = fileName, name = displayName });
        }

        return Ok(results);
    }

    // GET api/operationalstatus/{name}/{id}
    // Returns only the general data of the requested operational status JSON for the specific id
    [HttpGet("{name}/{id}")]
    public async Task<IActionResult> GetOperationalStatusOnlyGeneralData(string name, string id)
    {
        if (string.IsNullOrWhiteSpace(name))
            return BadRequest(new { message = "Operational Status file name is required." });
        if (string.IsNullOrWhiteSpace(id))
            return BadRequest(new { message = "Id is required." });

        var candidates = new[]
        {
            Path.GetFullPath(Path.Combine(_env.ContentRootPath, "..", "..", "data")),
            Path.GetFullPath(Path.Combine(_env.ContentRootPath, "..", "data")),
            Path.GetFullPath(Path.Combine(_env.ContentRootPath, "data"))
        };
        var dataDir = candidates.FirstOrDefault(Directory.Exists);
        if (dataDir == null)
            return NotFound(new { message = "Data directory not found." });

        var filePath = Path.Combine(dataDir, name + ".json");

        if (!System.IO.File.Exists(filePath))
            return NotFound(new { message = "Operational Status file not found.", requested = name });

        try
        {
            var json = await System.IO.File.ReadAllTextAsync(filePath);

            // Basic cleaning (allows comments/trailing commas in files)
            var cleaned = Regex.Replace(json, @"//.*(?=\r?$)", string.Empty, RegexOptions.Multiline);
            cleaned = Regex.Replace(cleaned, @"/\*.*?\*/", string.Empty, RegexOptions.Singleline);
            cleaned = Regex.Replace(cleaned, @",\s*(?=[}\]])", string.Empty);

            var root = JsonNode.Parse(cleaned);
            if (root == null)
                return StatusCode(500, new { message = "Failed to parse layout file (empty or invalid JSON)." });

            // Search for the item with matching id
            JsonObject? found = null;

            if (root is JsonArray arrRoot)
            {
                foreach (var item in arrRoot)
                {
                    if (item is JsonObject o && o["id"] != null)
                    {
                        var itemId = o["id"]!.ToJsonString().Trim('"');
                        if (string.Equals(itemId, id, StringComparison.OrdinalIgnoreCase))
                        {
                            found = o;
                            break;
                        }
                    }
                }
            }
            else if (root is JsonObject rootObj)
            {
                // search known arrays first
                var arrayKeys = new[] { "docks", "vessels", "cranes", "trucks", "yards", "warehouses" };

                foreach (var key in arrayKeys)
                {
                    if (rootObj[key] is JsonArray sourceArr)
                    {
                        foreach (var item in sourceArr)
                        {
                            if (item is JsonObject o && o["id"] != null)
                            {
                                var itemId = o["id"]!.ToJsonString().Trim('"');
                                if (string.Equals(itemId, id, StringComparison.OrdinalIgnoreCase))
                                {
                                    found = o;
                                    break;
                                }
                            }
                        }

                        if (found != null) break;
                    }
                }

                // fallback: search any other arrays present
                if (found == null)
                {
                    foreach (var kvp in rootObj)
                    {
                        if (arrayKeys.Contains(kvp.Key)) continue;
                        if (kvp.Value is JsonArray arr)
                        {
                            foreach (var item in arr)
                            {
                                if (item is JsonObject o && o["id"] != null)
                                {
                                    var itemId = o["id"]!.ToJsonString().Trim('"');
                                    if (string.Equals(itemId, id, StringComparison.OrdinalIgnoreCase))
                                    {
                                        found = o;
                                        break;
                                    }
                                }
                            }

                            if (found != null) break;
                        }
                    }
                }
            }

            if (found == null)
                return NotFound(new
                    { message = "Item with requested id not found in the operational status file.", requestedId = id });

            var outObj = new JsonObject();
            outObj["id"] = JsonNode.Parse(JsonSerializer.Serialize(id));
            if (found["generalData"] != null)
            {
                var gd = JsonNode.Parse(found["generalData"]!.ToJsonString());
                outObj["generalData"] = ApplyRelativeDates(gd);
            }

            var options = new JsonSerializerOptions { WriteIndented = false };
            return Content(outObj.ToJsonString(options), "application/json");
        }
        catch (Exception ex)
        {
            return StatusCode(500, new { message = "Failed to read or parse layout file.", error = ex.Message });
        }
    }

    // GET api/operationalstatus/{name}/{id}/full
    // Returns the full operational status JSON (including restrictedData) for the specific id
    [Authorize(Roles = "Admin, PortAuthority, LogisticsOperator")]
    [HttpGet("{name}/{id}/full")]
    public async Task<IActionResult> GetOperationalStatusFull(string name, string id)
    {
        if (string.IsNullOrWhiteSpace(name))
            return BadRequest(new { message = "Operational Status file name is required." });
        if (string.IsNullOrWhiteSpace(id))
            return BadRequest(new { message = "Id is required." });

        var candidates = new[]
        {
            Path.GetFullPath(Path.Combine(_env.ContentRootPath, "..", "..", "data")),
            Path.GetFullPath(Path.Combine(_env.ContentRootPath, "..", "data")),
            Path.GetFullPath(Path.Combine(_env.ContentRootPath, "data"))
        };
        var dataDir = candidates.FirstOrDefault(Directory.Exists);
        if (dataDir == null)
            return NotFound(new { message = "Data directory not found." });

        var filePath = Path.Combine(dataDir, name + ".json");
        if (!System.IO.File.Exists(filePath))
            return NotFound(new { message = "Operational Status file not found.", requested = name });

        try
        {
            var json = await System.IO.File.ReadAllTextAsync(filePath);

            // Basic cleaning (allows comments/trailing commas in files) then parse and return the matched object
            var cleaned = Regex.Replace(json, @"//.*(?=\r?$)", string.Empty, RegexOptions.Multiline);
            cleaned = Regex.Replace(cleaned, @"/\*.*?\*/", string.Empty, RegexOptions.Singleline);
            cleaned = Regex.Replace(cleaned, @",\s*(?=[}\]])", string.Empty);

            var root = JsonNode.Parse(cleaned);
            if (root == null)
                return StatusCode(500, new { message = "Failed to parse layout file (empty or invalid JSON)." });

            JsonObject? found = null;

            if (root is JsonArray arrRoot)
            {
                foreach (var item in arrRoot)
                {
                    if (item is JsonObject o && o["id"] != null)
                    {
                        var itemId = o["id"]!.ToJsonString().Trim('"');
                        if (string.Equals(itemId, id, StringComparison.OrdinalIgnoreCase))
                        {
                            found = o;
                            break;
                        }
                    }
                }
            }
            else if (root is JsonObject rootObj)
            {
                var arrayKeys = new[] { "docks", "vessels", "cranes", "trucks", "yards", "warehouses" };

                foreach (var key in arrayKeys)
                {
                    if (rootObj[key] is JsonArray sourceArr)
                    {
                        foreach (var item in sourceArr)
                        {
                            if (item is JsonObject o && o["id"] != null)
                            {
                                var itemId = o["id"]!.ToJsonString().Trim('"');
                                if (string.Equals(itemId, id, StringComparison.OrdinalIgnoreCase))
                                {
                                    found = o;
                                    break;
                                }
                            }
                        }

                        if (found != null) break;
                    }
                }

                if (found == null)
                {
                    foreach (var kvp in rootObj)
                    {
                        if (arrayKeys.Contains(kvp.Key)) continue;
                        if (kvp.Value is JsonArray arr)
                        {
                            foreach (var item in arr)
                            {
                                if (item is JsonObject o && o["id"] != null)
                                {
                                    var itemId = o["id"]!.ToJsonString().Trim('"');
                                    if (string.Equals(itemId, id, StringComparison.OrdinalIgnoreCase))
                                    {
                                        found = o;
                                        break;
                                    }
                                }
                            }

                            if (found != null) break;
                        }
                    }
                }
            }

            if (found == null)
                return NotFound(new
                    { message = "Item with requested id not found in the operational status file.", requestedId = id });

            var outObj = new JsonObject();
            outObj["id"] = JsonNode.Parse(JsonSerializer.Serialize(id));
            if (found["generalData"] != null)
            {
                var gd = JsonNode.Parse(found["generalData"]!.ToJsonString());
                outObj["generalData"] = ApplyRelativeDates(gd);
            }

            if (found["restrictedData"] != null)
            {
                var rd = JsonNode.Parse(found["restrictedData"]!.ToJsonString());
                outObj["restrictedData"] = ApplyRelativeDates(rd);
            }

            var options = new JsonSerializerOptions { WriteIndented = false };
            return Content(outObj.ToJsonString(options), "application/json");
        }
        catch (Exception ex)
        {
            return StatusCode(500, new { message = "Failed to read or parse layout file.", error = ex.Message });
        }
    }

    // GET api/operationalstatus/{name}/ids
    // Returns only the ids grouped by section (docks, vessels, cranes, trucks, yards, warehouses)
    [HttpGet("{name}/ids")]
    public async Task<IActionResult> GetOperationalStatusIds(string name)
    {
        if (string.IsNullOrWhiteSpace(name))
            return BadRequest(new { message = "Operational Status file name is required." });

        var candidates = new[]
        {
            Path.GetFullPath(Path.Combine(_env.ContentRootPath, "..", "..", "data")),
            Path.GetFullPath(Path.Combine(_env.ContentRootPath, "..", "data")),
            Path.GetFullPath(Path.Combine(_env.ContentRootPath, "data"))
        };
        var dataDir = candidates.FirstOrDefault(Directory.Exists);
        if (dataDir == null)
            return NotFound(new { message = "Data directory not found." });

        var filePath = Path.Combine(dataDir, name + ".json");
        if (!System.IO.File.Exists(filePath))
            return NotFound(new { message = "Operational Status file not found.", requested = name });

        try
        {
            var json = await System.IO.File.ReadAllTextAsync(filePath);
            var cleaned = Regex.Replace(json, @"//.*(?=\r?$)", string.Empty, RegexOptions.Multiline);
            cleaned = Regex.Replace(cleaned, @"/\*.*?\*/", string.Empty, RegexOptions.Singleline);
            cleaned = Regex.Replace(cleaned, @",\s*(?=[}\]])", string.Empty);

            var root = JsonNode.Parse(cleaned);
            if (root == null)
                return StatusCode(500,
                    new { message = "Failed to parse operational status file (empty or invalid JSON)." });

            var arrayKeys = new[] { "docks", "vessels", "cranes", "trucks", "yards", "warehouses" };
            var outObj = new JsonObject();

            if (root is JsonArray arrRoot)
            {
                var idsArr = new JsonArray();
                foreach (var item in arrRoot)
                {
                    if (item is JsonObject o && o["id"] != null)
                    {
                        var itemId = o["id"]!.ToJsonString().Trim('"');
                        idsArr.Add(itemId);
                    }
                }

                outObj["items"] = idsArr;
            }
            else if (root is JsonObject rootObj)
            {
                // collect known arrays
                foreach (var key in arrayKeys)
                {
                    if (rootObj[key] is JsonArray sourceArr)
                    {
                        var ids = new JsonArray();
                        foreach (var item in sourceArr)
                        {
                            if (item is JsonObject o && o["id"] != null)
                            {
                                var itemId = o["id"]!.ToJsonString().Trim('"');
                                ids.Add(itemId);
                            }
                        }

                        outObj[key] = ids;
                    }
                }

                // fallback: any other arrays -> include their ids under their key
                foreach (var kvp in rootObj)
                {
                    if (arrayKeys.Contains(kvp.Key)) continue;
                    if (kvp.Value is JsonArray arr)
                    {
                        var ids = new JsonArray();
                        foreach (var item in arr)
                        {
                            if (item is JsonObject o && o["id"] != null)
                            {
                                var itemId = o["id"]!.ToJsonString().Trim('"');
                                ids.Add(itemId);
                            }
                        }

                        if (ids.Count > 0)
                            outObj[kvp.Key] = ids;
                    }
                }
            }

            var options = new JsonSerializerOptions { WriteIndented = false };
            return Content(outObj.ToJsonString(options), "application/json");
        }
        catch (Exception ex)
        {
            return StatusCode(500,
                new { message = "Failed to read or parse operational status file.", error = ex.Message });
        }
    }

    // GET api/operationalstatus/{name}/vessel/{id}
    // Returns the status of a specific vessel from the operational status file
    [Authorize(Roles = "Admin, LogisticsOperator")]
    [HttpGet("{name}/vessel/{vesselId}")]
    public async Task<IActionResult> GetVesselStatus(string name, string vesselId)
    {
        if (string.IsNullOrWhiteSpace(name))
            return BadRequest(new { message = "Operational Status file name is required." });
        if (string.IsNullOrWhiteSpace(vesselId))
            return BadRequest(new { message = "Vessel Id is required." });

        var candidates = new[]
        {
            Path.GetFullPath(Path.Combine(_env.ContentRootPath, "..", "..", "data")),
            Path.GetFullPath(Path.Combine(_env.ContentRootPath, "..", "data")),
            Path.GetFullPath(Path.Combine(_env.ContentRootPath, "data"))
        };
        var dataDir = candidates.FirstOrDefault(Directory.Exists);
        if (dataDir == null)
            return NotFound(new { message = "Data directory not found." });

        var filePath = Path.Combine(dataDir, name + ".json");
        if (!System.IO.File.Exists(filePath))
            return NotFound(new { message = "Operational Status file not found.", requested = name });

        try
        {
            var json = await System.IO.File.ReadAllTextAsync(filePath);

            // Basic cleaning (allows comments/trailing commas in files) then parse and return the matched object
            var cleaned = Regex.Replace(json, @"//.*(?=\r?$)", string.Empty, RegexOptions.Multiline);
            cleaned = Regex.Replace(cleaned, @"/\*.*?\*/", string.Empty, RegexOptions.Singleline);
            cleaned = Regex.Replace(cleaned, @",\s*(?=[}\]])", string.Empty);

            var root = JsonNode.Parse(cleaned);
            if (root == null)
                return StatusCode(500, new { message = "Failed to parse layout file (empty or invalid JSON)." });

            // Simplified behaviour: only look in 'vessels'. If 'vessels' doesn't exist return BadRequest (not a vessel).
            if (root is not JsonObject rootObj || rootObj["vessels"] is not JsonArray vesselsArr)
            {
                return BadRequest(new { message = "Requested id is not a vessel.", requestedId = vesselId });
            }

            foreach (var item in vesselsArr)
            {
                if (item is JsonObject vo && vo["id"] != null)
                {
                    var itemId = vo["id"]!.ToJsonString().Trim('"');
                    if (string.Equals(itemId, vesselId, StringComparison.OrdinalIgnoreCase))
                    {
                        if (vo["restrictedData"] is JsonObject rd)
                        {
                            // search recursively for any property name that ends with ".OPERATIONAL_STATUS"
                            string? op = FindOperationalStatusInNode(rd);

                            if (op != null)
                                return Ok(new { operationalStatus = op });
                        }

                        return NotFound(new { message = "Operational status not found for the requested vessel id.", requestedId = vesselId });
                    }
                }
            }

            // vessels array exists but id not found
            return NotFound(new { message = "Vessel id not found.", requestedId = vesselId });
        }
        catch (Exception ex)
        {
            return StatusCode(500, new { message = "Failed to read or parse layout file.", error = ex.Message });
        }
    }

    /// <summary>
    /// Recursively searches a JsonNode for a property that indicates operational status.
    /// </summary>
    /// <param name="node">
    /// The JsonNode to search.
    /// </param>
    /// <returns>
    /// The operational status string if found; otherwise, null.
    /// </returns>
    private static string? FindOperationalStatusInNode(JsonNode? node)
    {
        if (node == null) return null;

        if (node is JsonObject obj)
        {
            foreach (var kvp in obj)
            {
                var key = kvp.Key;
                if (key.EndsWith(".OPERATIONAL_STATUS", StringComparison.OrdinalIgnoreCase) ||
                    key.Equals("OPERATIONAL_STATUS.VESSELS.OPERATIONAL_STATUS", StringComparison.OrdinalIgnoreCase) ||
                    key.Equals("operationalStatus", StringComparison.OrdinalIgnoreCase))
                {
                    if (kvp.Value != null)
                        return kvp.Value.ToJsonString().Trim('"');
                }

                if (kvp.Value is JsonObject || kvp.Value is JsonArray)
                {
                    var res = FindOperationalStatusInNode(kvp.Value);
                    if (res != null) return res;
                }
            }
        }
        else if (node is JsonArray arr)
        {
            foreach (var item in arr)
            {
                if (item is JsonObject || item is JsonArray)
                {
                    var res = FindOperationalStatusInNode(item);
                    if (res != null) return res;
                }
            }
        }

        return null;
    }

    /// <summary>
    /// Recursively processes a JsonNode to replace relative date strings with absolute date strings.
    /// </summary>
    private static JsonNode? ApplyRelativeDates(JsonNode? node)
    {
        if (node == null) return null;

        if (node is JsonValue jv)
        {
            if (jv.TryGetValue<string>(out var s))
            {
                s = s.Trim();
                if (!string.IsNullOrEmpty(s))
                {
                    // accept decimals with comma or dot, e.g. +1,5 or +1.5
                    var m = Regex.Match(s, @"^[+-]\d+(?:[.,]\d+)?$");
                    if (m.Success)
                    {
                        // normalize comma to dot for parsing
                        var normalized = s.Replace(',', '.');
                        if (double.TryParse(normalized, System.Globalization.NumberStyles.Float,
                                System.Globalization.CultureInfo.InvariantCulture, out var days))
                        {
                            // use local time so the returned value reflects present day/time
                            var dt = DateTime.Now.AddDays(days);
                            // format as requested: dd/MM/yyyy hh/mm (user asked hh:mm with slash)
                            var formatted = dt.ToString("dd/MM/yyyy HH:mm",
                                System.Globalization.CultureInfo.InvariantCulture);
                            return JsonValue.Create(formatted);
                        }
                    }
                }
            }

            // return a fresh clone of the value so it can be added to new parents safely
            return JsonNode.Parse(jv.ToJsonString());
        }

        if (node is JsonObject obj)
        {
            var newObj = new JsonObject();
            foreach (var kvp in obj)
            {
                newObj[kvp.Key] = ApplyRelativeDates(kvp.Value);
            }

            return newObj;
        }

        if (node is JsonArray arr)
        {
            var newArr = new JsonArray();
            foreach (var item in arr)
            {
                newArr.Add(ApplyRelativeDates(item));
            }

            return newArr;
        }

        return node;
    }
}
