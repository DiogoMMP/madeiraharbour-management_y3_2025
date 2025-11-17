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
    /// Compute a docking schedule from an explicit request payload.
    /// Request items may optionally include estimated unload/load durations (days) and preferred dock id.
    /// If durations are omitted the scheduler will use simple heuristics based on vessel size.
    /// </summary>
    [HttpPost("compute")]
    public async Task<ActionResult<object>> Compute([FromBody] DockingScheduleDTO request)
    {
        var res = await _scheduleService.ComputeScheduleAsync(request);
        return Ok(res);
    }
    
    /// <summary>
    /// Remove a fact from the docking schedule.
    /// </summary>
    /// <param name="request">The request containing the fact to be removed.</param>
    /// <returns>An object indicating the result of the operation.</returns>
    [HttpPost("remove")]
    public async Task<ActionResult<object>> RemoveFact([FromBody] DockingScheduleDTO request)
    {
        var res = await _scheduleService.RemoveFactAsync(request);
        return Ok(res);
    }

    /// <summary>
    /// Run the docking schedule.
    /// </summary>
    /// <returns>An object indicating the result of the operation.</returns>
    [HttpGet("run")]
    public async Task<ActionResult<object>> RunSchedule()
    {
        var res = await _scheduleService.RunScheduleAsync();
        return Ok(res);
    }
}
