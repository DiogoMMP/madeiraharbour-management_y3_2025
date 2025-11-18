using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Authorization;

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
    // Returns the JSON content of the requested layout. Example: GET api/portlayout/port_layout_1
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
            // Return raw JSON with proper content type
            return Content(json, "application/json");
        }
        catch (Exception ex)
        {
            return StatusCode(500, new { message = "Failed to read layout file.", error = ex.Message });
        }
    }
}