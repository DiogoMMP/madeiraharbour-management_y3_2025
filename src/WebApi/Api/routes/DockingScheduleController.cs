using Microsoft.AspNetCore.Mvc;
using Application.Services;
using DataModel.DTO;
using Microsoft.AspNetCore.Authorization; // added

namespace Api.routes;

/// <summary>
/// Controller for managing docking schedules
/// </summary>
[Route("api/[controller]")]
[ApiController]
[Authorize(Roles = "Admin, LogisticsOperator")]
public class DockingScheduleController : ControllerBase
{
    /// <summary>
    /// Service for docking schedule operations
    /// </summary>
    private readonly DockingScheduleService _scheduleService;

    /// <summary>
    /// Constructor to initialize the controller with the docking schedule service
    /// </summary>
    /// <param name="scheduleService">The docking schedule service</param>
    public DockingScheduleController(DockingScheduleService scheduleService)
    {
        _scheduleService = scheduleService;
    }
    
    /// <summary>
    /// Get a sample docking schedule for testing purposes.
    /// </summary>
    /// <returns>
    /// A sample DockingScheduleDTO object.
    /// </returns>
    [HttpGet("shedulling/get")]
    public async Task<ActionResult<IEnumerable<DockingScheduleDTO>>> GetSampleSchedule()
    {
        var res = await _scheduleService.GetSampleScheduleAsync();
        return Ok(res);
    }

    /// <summary>
    /// Run the docking schedule using the greedy approach.
    /// Accepts a list of DockingScheduleDTO in the request body and query parameters for dock/staff/cranes.
    /// </summary>
    /// <returns>An object indicating the result of the operation.</returns>
    [HttpPost("run")]
    public async Task<ActionResult<object>> RunSchedule([FromQuery] string dockId, [FromQuery] List<string> staffIds, [FromQuery] List<string> craneIds, [FromBody] List<DockingScheduleDTO> schedules)
    {
        var res = await _scheduleService.RunScheduleAsync(dockId, staffIds , craneIds, schedules);
        return Ok(res);
    }

    /// <summary>
    /// Run the docking schedule using the brute-force approach.
    /// Accepts a list of DockingScheduleDTO in the request body and query parameters for dock/staff/cranes.
    /// Returns the same payload shape as the greedy endpoint.
    /// </summary>
    /// <returns>An object indicating the result of the operation.</returns>
    [HttpPost("run/bruteforce")]
    public async Task<ActionResult<object>> RunScheduleBruteforce([FromQuery] string dockId, [FromQuery] List<string> staffIds, [FromQuery] List<string> craneIds, [FromBody] List<DockingScheduleDTO> schedules)
    {
        var res = await _scheduleService.RunScheduleBruteforceAsync(dockId, staffIds , craneIds, schedules);
        return Ok(res);
    }

    /// <summary>
    /// Run the multi-crane scheduling heuristic which assigns vessels to multiple cranes and returns detailed assignments.
    /// </summary>
    [HttpPost("run/multicrane")]
    public async Task<ActionResult<MultiCraneScheduleResponseDto>> RunMultiCraneSchedule([FromQuery] string dockId, [FromQuery] List<string>? staffIds, [FromQuery] List<string>? craneIds, [FromBody] MultiCraneScheduleRequestDto request)
    {
        var res = await _scheduleService.RunMultiCraneScheduleAsync(dockId, staffIds, craneIds, request);
        return Ok(res);
    }
    
}