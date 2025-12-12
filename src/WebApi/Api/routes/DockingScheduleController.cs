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
    /// Run the multi-crane scheduling bruteforce which assigns vessels to multiple cranes and returns detailed assignments.
    /// </summary>
    [HttpPost("run/multicrane/bruteforce")]
    public async Task<ActionResult<MultiCraneScheduleResponseDto>> RunMultiCraneScheduleBruteforce([FromQuery] string dockId, [FromQuery] List<string>? staffIds, [FromQuery] List<string>? craneIds, [FromBody] MultiCraneScheduleRequestDto request)
    {
        string method = "bruteforce"; // This line is just to illustrate the difference; the service method remains the same.
        var res = await _scheduleService.RunMultiCraneScheduleAsync(dockId, staffIds, craneIds,method, request);
        return Ok(res);
    }
    
    /// <summary>
    /// Run the multi-crane scheduling  which assigns vessels to multiple cranes and returns detailed assignments.
    /// </summary>
    [HttpPost("run/multicrane/greedy")]
    public async Task<ActionResult<MultiCraneScheduleResponseDto>> RunMultiCraneScheduleGreedy([FromQuery] string dockId, [FromQuery] List<string>? staffIds, [FromQuery] List<string>? craneIds, [FromBody] MultiCraneScheduleRequestDto request)
    {
        string method = "greedy"; // This line is just to illustrate the difference; the service method remains the same.
        var res = await _scheduleService.RunMultiCraneScheduleAsync(dockId, staffIds, craneIds,method, request);
        return Ok(res);
    }
    
    /// <summary>
    /// Run the genetic algorithm scheduling which uses evolutionary computation to optimize vessel scheduling.
    /// Accepts genetic algorithm parameters: popSize (population size), maxGen (maximum generations), and timeLimit (seconds).
    /// </summary>
    [HttpPost("run/multicrane/genetic")]
    public async Task<ActionResult<MultiCraneScheduleResponseDto>> RunMultiCraneScheduleGenetic(
        [FromQuery] string dockId, 
        [FromQuery] List<string>? staffIds, 
        [FromQuery] List<string>? craneIds, 
        [FromQuery] int popSize,
        [FromQuery] int maxGen,
        [FromQuery] double timeLimit,
        [FromBody] MultiCraneScheduleRequestDto request)
    {
        // Use default values if not provided
        int actualPopSize = popSize;
        int actualMaxGen = maxGen ;
        double actualTimeLimit = timeLimit;
        
        var res = await _scheduleService.RunScheduleGeneticAsync(dockId, staffIds, craneIds, actualPopSize, actualMaxGen, actualTimeLimit, request);
        return Ok(res);
    }
    
    /// <summary>
    /// Automatically selects and runs the best scheduling algorithm based on problem scale.
    /// - Small instances (&lt;= 5 vessels): Brute Force (optimal)
    /// - Medium instances (6-10 vessels): Greedy heuristic
    /// - Large instances (&gt; 10 vessels): Genetic Algorithm
    /// Accepts GA parameters: popSize (population size), maxGen (maximum generations), and timeLimit (seconds).
    /// GA parameters are only used when the genetic algorithm is selected. Default values: popSize=20, maxGen=100, timeLimit=5.
    /// </summary>
    [HttpPost("run/multicrane/auto")]
    public async Task<ActionResult<MultiCraneScheduleResponseDto>> RunMultiCraneScheduleAuto(
        [FromQuery] string dockId, 
        [FromQuery] List<string>? staffIds, 
        [FromQuery] List<string>? craneIds, 
        [FromQuery] int popSize,
        [FromQuery] int maxGen,
        [FromQuery] double timeLimit,
        [FromBody] MultiCraneScheduleRequestDto request)
    {
        // Use default values if not provided
        int actualPopSize = popSize;
        int actualMaxGen = maxGen;
        double actualTimeLimit = timeLimit;
        
        var res = await _scheduleService.RunScheduleAutoAsync(dockId, staffIds, craneIds, actualPopSize, actualMaxGen, actualTimeLimit, request);
        return Ok(res);
    }
    
    
}