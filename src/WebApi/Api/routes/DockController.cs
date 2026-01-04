using Application.Services;
using DataModel.DTO;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Authorization;

namespace Api.routes;

/// <summary>
/// Controller for managing docks
/// </summary>
[Route("api/[controller]")]
[ApiController]
[Authorize(Roles = "Admin, PortAuthority, LogisticsOperator")]
public class DockController : ControllerBase
{
    /// <summary>
    /// Service for dock operations
    /// </summary>
    private readonly DockService _dockService;

    /// <summary>
    /// Constructor to initialize the controller with the dock service
    /// </summary>
    /// <param name="dockService">The dock service</param>  
    public DockController(DockService dockService)
    {
        _dockService = dockService;
    }
    
    /// <summary>
    /// Retrieves all docks
    /// </summary>
    /// <returns>A collection of DockDTOs</returns> 
    [HttpGet]
    public async Task<ActionResult<IEnumerable<DockDTO>>> GetAll()
    {
        var docks = await _dockService.GetAll();
        return Ok(docks);
    }
    
    /// <summary>
    /// Retrieves a dock by its DockId
    /// </summary>
    /// <param name="dockId">The DockId of the dock to retrieve</param>
    /// <returns>The DockDTO if found, otherwise NotFound</returns>
    [HttpGet("{dockId}")]
    public async Task<ActionResult<DockDTO>> GetByDockId([FromRoute] string dockId)
    {
        var dock = await _dockService.GetByDockId(dockId);
        if (dock == null)
            return NotFound();
        return Ok(dock);
    }

    /// <summary>
    /// Retrieves a dock by its name
    /// </summary>
    /// <param name="dockName">The name of the dock to retrieve</param>
    /// <returns>The DockDTO if found, otherwise NotFound</returns>
    [HttpGet("name/{dockName}")]
    public async Task<ActionResult<DockDTO>> GetByName([FromRoute] string dockName)
    {
        var dock = await _dockService.GetByName(dockName);
        if (dock == null)
            return NotFound();
        return Ok(dock);
    }

    /// <summary>
    /// Retrieves docks by vessel type name
    /// </summary>
    /// <param name="vesselTypeName">The vessel type name to filter docks</param>
    /// <returns>A collection of DockDTOs if found, otherwise NotFound</returns>
    [HttpGet("vesselType/{vesselTypeName}")]
    public async Task<ActionResult<IEnumerable<DockDTO>>> GetByVesselType([FromRoute] string vesselTypeName)
    {
        var docks = await _dockService.GetByVesselType(vesselTypeName);

        if (docks == null || !docks.Any())
            return NotFound();

        return Ok(docks);
    }
    
    /// <summary>
    /// Retrieves docks by location
    /// </summary>
    /// <param name="location">The location to filter docks</param>
    /// <returns>A collection of DockDTOs if found, otherwise NotFound</returns>
    [HttpGet("location/{location}")]
    public async Task<ActionResult<IEnumerable<DockDTO>>> GetByLocation([FromRoute] string location)
    {
        var docks = await _dockService.GetByLocation(location);

        if (docks == null || !docks.Any())
            return NotFound();

        return Ok(docks);
    }

    /// <summary>
    /// Creates a new dock
    /// </summary>
    /// <param name="dockDto">The DockDTO containing the data for the new dock</param>
    /// <returns>The created DockDTO</returns>
    [HttpPost]
    public async Task<ActionResult<DockDTO>> Create([FromBody] DockDTO dockDto)
    {
        var (isSuccess, createdDock, errorMessages) = await _dockService.Create(dockDto);

        if (!isSuccess)
            return BadRequest(new { Errors = errorMessages });

        if (createdDock == null)
            return StatusCode(500, new { Errors = new List<string> { "Failed to create Dock." } });
        
        return CreatedAtAction(nameof(GetByDockId),
            new { dockId = createdDock.DockId }, createdDock);
    }

    /// <summary>
    /// Updates an existing dock
    /// </summary>
    /// <param name="dockId">The DockId of the dock to update</param>
    /// <param name="dockDTO">The DockDTO containing the updated data</param>
    /// <returns>The updated DockDTO if successful, otherwise an error response</returns>
    [HttpPut("update/{dockId}")]
    public async Task<ActionResult<DockDTO>> Update([FromRoute] string dockId,
        [FromBody] DockDTO dockDTO)
    {
        var errorMessages = new List<string>();
        bool isSuccess = await _dockService.Update(dockId, dockDTO, errorMessages);

        if (!isSuccess)
        {
            if (errorMessages.Contains("Not found"))
                return NotFound(new { Errors = errorMessages });
            return BadRequest(new { Errors = errorMessages });
        }

        
        var idToFetch = !string.IsNullOrWhiteSpace(dockDTO.DockId)
            ? dockDTO.DockId
            : dockId;

        var updatedDock = await _dockService.GetByDockId(idToFetch);
        return Ok(updatedDock);
    }
}