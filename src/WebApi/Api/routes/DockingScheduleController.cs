using Microsoft.AspNetCore.Mvc;
using Application.Services;
using DataModel.DTO;
using Microsoft.AspNetCore.Authorization; // added
using Microsoft.Extensions.Configuration; // added
using Microsoft.Extensions.Logging; // added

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
    private readonly IConfiguration? _configuration;
    private readonly ILogger<DockingScheduleController> _logger;

    /// <summary>
    /// Constructor to initialize the controller with the docking schedule service
    /// </summary>
    /// <param name="scheduleService">The docking schedule service</param>
    /// <param name="configuration">Configuration for API keys</param>
    /// <param name="logger">Logger instance</param>
    public DockingScheduleController(
        DockingScheduleService scheduleService,
        IConfiguration configuration,
        ILogger<DockingScheduleController> logger)
    {
        _scheduleService = scheduleService;
        _configuration = configuration;
        _logger = logger;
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
    
    /// <summary>
    /// Run the Multi-Dock Rebalancing optimization (US 4.3.3).
    /// Accepts a definition of multiple docks with specific resources and a list of vessels.
    /// Returns the distribution of vessels per dock, local schedules, and global metrics.
    /// </summary>
    [HttpPost("run/multidock/rebalance")]
    public async Task<ActionResult<MultiDockResponseDto>> RunMultiDockRebalance([FromBody] MultiDockRequestDto request)
    {
        // Basic validation
        if (request == null || !request.Docks.Any())
        {
            return BadRequest(new { message = "Invalid request: At least one dock must be defined." });
        }
        
        if (!request.Vessels.Any())
        {
            return BadRequest(new { message = "Invalid request: Vessel list cannot be empty." });
        }

        var res = await _scheduleService.RunMultiDockRebalanceAsync(request);
        return Ok(res);
    }
    
    /// <summary>
    /// Confirms and applies the rebalanced dock assignments.
    /// Logs the changes with the Officer ID and timestamps as per US 4.3.3.
    /// </summary>
    /// <param name="request">The confirmation details containing the Officer ID and list of changes.</param>
    /// <returns>Success status.</returns>
    [HttpPost("run/multidock/confirm")]
    public async Task<ActionResult> ConfirmRebalance([FromBody] ConfirmRebalanceRequestDto request)
    {
        if (request == null || string.IsNullOrWhiteSpace(request.OfficerId) || !request.Reassignments.Any())
        {
            return BadRequest("Invalid request: OfficerId and Reassignments are required.");
        }

        var success = await _scheduleService.ConfirmRebalanceAsync(request);
        
        if (!success)
        {
            return StatusCode(500, "One or more updates failed. Check server logs.");
        }

        return Ok(new { message = "Rebalancing confirmed and logged successfully." });
    }

    /// <summary>
    /// INTERNAL USE ONLY - For OEM Module Backend-to-Backend Communication.
    /// Runs scheduling algorithm based on the specified algorithm type.
    /// This endpoint is protected by API Key validation (X-Internal-Api-Key header).
    /// Only the OEM (Operation Execution Management) module should have access to this endpoint.
    /// - greedy: Fast heuristic algorithm
    /// - bruteforce: Exhaustive search (optimal but slow)
    /// - genetic: Genetic algorithm with evolutionary computation
    /// - auto: Automatically selects best algorithm based on problem scale
    /// </summary>
    [AllowAnonymous]
    [HttpPost("internal/run/multicrane/{algorithm}")]
    public async Task<ActionResult<MultiCraneScheduleResponseDto>> RunScheduleInternal(
        string algorithm,
        [FromBody] MultiCraneScheduleRequestDto request,
        [FromQuery] string? dockId,
        [FromQuery] List<string>? staffIds,
        [FromQuery] List<string>? craneIds,
        [FromQuery] int popSize = 20,
        [FromQuery] int maxGen = 100,
        [FromQuery] double timeLimit = 5,
        [FromQuery] int? availableStaffCount = null)
    {
        try
        {
            // Validate internal API key for backend-to-backend communication
            var configuredKey = _configuration?["InternalApiKey"];
            if (string.IsNullOrWhiteSpace(configuredKey))
            {
                _logger.LogError("InternalApiKey not configured - internal endpoint is not secure!");
                return StatusCode(500, new { error = "Internal API configuration error" });
            }

            if (!Request.Headers.TryGetValue("X-Internal-Api-Key", out var providedKey) || providedKey != configuredKey)
            {
                _logger.LogWarning("Unauthorized access attempt to internal DockingSchedule endpoint from {IP}", HttpContext.Connection.RemoteIpAddress);
                return Unauthorized(new { error = "Invalid or missing internal API key" });
            }

            _logger.LogInformation("Internal API call: Running {Algorithm} scheduling algorithm for OEM module from {IP}", 
                algorithm, HttpContext.Connection.RemoteIpAddress);

            // Validate request body
            if (request == null)
            {
                _logger.LogError("Internal API: Request body is null");
                return BadRequest(new { error = "Request body is required" });
            }

            if (request.Vessels == null || !request.Vessels.Any())
            {
                _logger.LogError("Internal API: No vessels provided in request");
                return BadRequest(new { error = "At least one vessel is required" });
            }

            // Validate dockId
            if (string.IsNullOrWhiteSpace(dockId))
            {
                _logger.LogError("Internal API: dockId is required");
                return BadRequest(new { error = "dockId is required" });
            }

            // Log request details for debugging
            _logger.LogInformation("Internal API: Processing {VesselCount} vessels for dock {DockId}", 
                request.Vessels.Count, dockId);
            _logger.LogInformation("Internal API: StaffIds count: {StaffCount}, CraneIds count: {CraneCount}", 
                staffIds?.Count ?? 0, craneIds?.Count ?? 0);

            // Handle staffIds - if not provided, check availableStaffCount or use default
            if ((staffIds == null || !staffIds.Any()) && availableStaffCount.HasValue)
            {
                _logger.LogInformation("Internal API: Using availableStaffCount={Count} instead of explicit staffIds", 
                    availableStaffCount.Value);
                // Generate dummy staff IDs based on count
                staffIds = Enumerable.Range(1, availableStaffCount.Value)
                    .Select(i => $"staff-{i}")
                    .ToList();
            }

            // Validate algorithm
            var alg = algorithm.ToLower();
            if (alg != "greedy" && alg != "bruteforce" && alg != "genetic" && alg != "auto")
            {
                _logger.LogError("Internal API: Unknown algorithm: {Algorithm}", algorithm);
                return BadRequest(new { error = $"Unknown algorithm: {algorithm}. Valid options: greedy, bruteforce, genetic, auto" });
            }

            // Validate staffIds is not empty for multicrane algorithms
            if (staffIds == null || !staffIds.Any())
            {
                _logger.LogError("Internal API: staffIds is required and must contain at least one staff id (provide via query or availableStaffCount)");
                return BadRequest(new { 
                    success = false,
                    message = "staffIds is required and must contain at least one staff id (provide via query or availableStaffCount).",
                    assignments = new List<object>(),
                    orderedSchedule = new List<object>(),
                    totalDelayHours = 0,
                    assignedDockId = string.Empty,
                    assignedStaffIds = new List<string>(),
                    assignedCraneIds = new List<string>(),
                    craneUsages = new List<object>(),
                    totalCraneWorkedHours = 0
                });
            }

            // Route to the appropriate algorithm
            MultiCraneScheduleResponseDto res;
            
            _logger.LogInformation("Internal API: Calling scheduling service with algorithm: {Algorithm}", alg);
            
            if (alg == "genetic")
            {
                res = await _scheduleService.RunScheduleGeneticAsync(dockId, staffIds, craneIds, popSize, maxGen, timeLimit, request);
            }
            else if (alg == "auto")
            {
                res = await _scheduleService.RunScheduleAutoAsync(dockId, staffIds, craneIds, popSize, maxGen, timeLimit, request);
            }
            else
            {
                // For greedy and bruteforce, use the generic method
                res = await _scheduleService.RunMultiCraneScheduleAsync(dockId, staffIds, craneIds, alg, request);
            }

            _logger.LogInformation("Internal API: Scheduling completed successfully with {AssignmentCount} assignments", 
                res?.Assignments?.Count ?? 0);

            return Ok(res);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Internal API: Error processing scheduling request for algorithm {Algorithm}", algorithm);
            return StatusCode(500, new { 
                error = "Internal server error while processing scheduling request", 
                details = ex.Message 
            });
        }
    }
}