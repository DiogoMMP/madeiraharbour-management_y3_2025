using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Authorization;
using System.Text.Json;
using System.Text.Json.Nodes;
using System.IO;
using System.Linq;

namespace Api.routes;

[ApiController]
[Route("api/[controller]")]
[Authorize(Roles = "Admin, LogisticsOperator, PortAuthority, ShippingAgentRepresentative")]
public class PortLayoutController : ControllerBase
{
    private readonly IHostEnvironment _env;

    public PortLayoutController(IHostEnvironment env)
    {
        _env = env ?? throw new ArgumentNullException(nameof(env));
    }

    // GET api/portlayout
    // Returns a list of available layout file names (without extension)
    [HttpGet]
    public IActionResult GetAvailableLayouts()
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

        var files = Directory.EnumerateFiles(dataDir, "port_layout_*.json")
            .Select(f => Path.GetFileNameWithoutExtension(f))
            .OrderBy(n => n)
            .ToList();

        return Ok(files);
    }

    // GET api/portlayout/{name}
    // Returns only the fixed parts of the requested layout JSON (name, dimensions, docks, yards, warehouses)
    [HttpGet("{name}")]
    public async Task<IActionResult> GetLayout(string name)
    {
        if (string.IsNullOrWhiteSpace(name))
            return BadRequest(new { message = "Layout name is required." });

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
            return NotFound(new { message = "Layout file not found.", requested = name });

        try
        {
            var json = await System.IO.File.ReadAllTextAsync(filePath);

            // Parse into JsonNode and extract only the fixed resources
            var root = JsonNode.Parse(json);
            var result = new JsonObject();

            // Always include name if present in file, otherwise include the requested name
            if (root?["name"] != null)
                result["name"] = JsonNode.Parse(root["name"]!.ToJsonString());
            else
                result["name"] = name;

            // Copy dimensions if present
            if (root?["dimensions"] is JsonNode dims)
                result["dimensions"] = JsonNode.Parse(dims.ToJsonString());

            // Copy docks, yards, warehouses if present
            if (root?["docks"] is JsonNode docks)
                result["docks"] = JsonNode.Parse(docks.ToJsonString());
            if (root?["yards"] is JsonNode yards)
                result["yards"] = JsonNode.Parse(yards.ToJsonString());
            if (root?["warehouses"] is JsonNode whs)
                result["warehouses"] = JsonNode.Parse(whs.ToJsonString());

            // Copy custom park/building arrays if present (solar parks, wind parks, admin buildings, car parks)
            if (root?["solarParks"] is JsonNode solar)
                result["solarParks"] = JsonNode.Parse(solar.ToJsonString());
            if (root?["windParks"] is JsonNode wind)
                result["windParks"] = JsonNode.Parse(wind.ToJsonString());
            if (root?["adminBuildings"] is JsonNode admin)
                result["adminBuildings"] = JsonNode.Parse(admin.ToJsonString());
            if (root?["carParks"] is JsonNode cars)
                result["carParks"] = JsonNode.Parse(cars.ToJsonString());

            // Copy groundExtension if present so frontend can read custom extension instructions
            if (root?["groundExtension"] is JsonNode groundExt)
                result["groundExtension"] = JsonNode.Parse(groundExt.ToJsonString());

            // Return the filtered JSON
            return Content(result.ToJsonString(new JsonSerializerOptions { WriteIndented = false }), "application/json");
        }
        catch (Exception ex)
        {
            return StatusCode(500, new { message = "Failed to read or parse layout file.", error = ex.Message });
        }
    }

    // GET api/portlayout/{name}/resources
    // Returns only the dynamic resources from the layout file (vessels, cranes, trucks)
    [HttpGet("{name}/resources")]
    public async Task<IActionResult> GetLayoutResources(string name)
    {
        if (string.IsNullOrWhiteSpace(name))
            return BadRequest(new { message = "Layout name is required." });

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
            return NotFound(new { message = "Layout file not found.", requested = name });

        try
        {
            var json = await System.IO.File.ReadAllTextAsync(filePath);
            var root = JsonNode.Parse(json);
            var result = new JsonObject();

            // Copy dynamic resources if they exist
            if (root?["vessels"] is JsonNode vessels)
                result["vessels"] = JsonNode.Parse(vessels.ToJsonString());
            if (root?["cranes"] is JsonNode cranes)
                result["cranes"] = JsonNode.Parse(cranes.ToJsonString());
            if (root?["trucks"] is JsonNode trucks)
                result["trucks"] = JsonNode.Parse(trucks.ToJsonString());

            return Content(result.ToJsonString(new JsonSerializerOptions { WriteIndented = false }), "application/json");
        }
        catch (Exception ex)
        {
            return StatusCode(500, new { message = "Failed to read or parse layout resources.", error = ex.Message });
        }
    }
}