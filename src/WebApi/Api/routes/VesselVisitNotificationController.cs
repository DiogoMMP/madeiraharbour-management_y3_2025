using Microsoft.AspNetCore.Mvc;
using Application.Services;
using DataModel.DTO;
using Microsoft.AspNetCore.Authorization;

namespace Api.routes;

/// <summary>
/// Controller for managing Vessel Visit Notifications.
/// </summary>
[Route("api/[controller]")]
[ApiController]
[Authorize(Roles = "Admin, PortAuthority, ShippingAgentRepresentative, LogisticsOperator")]
public class VesselVisitNotificationController : ControllerBase
{
    /// <summary>
    /// Service for handling Vessel Visit Notification operations.
    /// </summary>
    private readonly VesselVisitNotificationService _vesselVisitNotificationService;
    private readonly ILogger<VesselVisitNotificationController> _logger;
    private readonly IConfiguration? _configuration;

    /// <summary>
    /// Constructor for VesselVisitNotificationController.
    /// </summary>
    public VesselVisitNotificationController(
        VesselVisitNotificationService vesselVisitNotificationService, 
        ILogger<VesselVisitNotificationController> logger,
        IConfiguration? configuration = null)
    {
        _vesselVisitNotificationService = vesselVisitNotificationService;
        _logger = logger;
        _configuration = configuration;
    }
    
    /// <summary>
    /// Retrieves all Vessel Visit Notifications.
    /// </summary>
    [HttpGet]
    public async Task<ActionResult<IEnumerable<VesselVisitNotificationDTO>>> GetAll()
    {
        var notifications = await _vesselVisitNotificationService.GetAll();
        return Ok(notifications);
    }
    
    /// <summary>
    /// Retrieves a Vessel Visit Notification by its ID.
    /// </summary>
    /// <param name="vesselVisitNotificationId">The ID of the Vessel Visit Notification.</param>
    /// <returns>The Vessel Visit Notification if found; otherwise, NotFound.</returns>
    [HttpGet("{vesselVisitNotificationId}")]
    public async Task<ActionResult<VesselVisitNotificationDTO>> GetByVvnId([FromRoute] string vesselVisitNotificationId)
    {
        var notification = await _vesselVisitNotificationService.GetByVvnId(vesselVisitNotificationId);
        if (notification == null)
            return NotFound();
        return Ok(notification);
    }
    
    /// <summary>
    /// Retrieves Vessel Visit Notifications by Vessel IMO number.
    /// </summary>
    /// <param name="vesselImo">The IMO number of the vessel.</param>
    /// <returns>A list of Vessel Visit Notifications associated with the specified vessel.</returns>
    [HttpGet("vessel/{vesselImo}")]
    public async Task<ActionResult<IEnumerable<VesselVisitNotificationDTO>>> GetByVessel([FromRoute] string vesselImo)
    {
        var notifications = await _vesselVisitNotificationService.GetByVessel(vesselImo);

        if (!notifications.Any())
            return NotFound();

        return Ok(notifications);
    }

    /// <summary>
    /// Retrieves Vessel Visit Notifications by Representative ID.
    /// </summary>
    /// <param name="representativeId">The ID of the representative.</param>
    /// <returns>A list of Vessel Visit Notifications associated with the specified representative.</returns>
    [HttpGet("representative/{representativeId}")]
    public async Task<ActionResult<IEnumerable<VesselVisitNotificationDTO>>> GetByRepresentative(
        [FromRoute] string representativeId)
    {
        if (string.IsNullOrWhiteSpace(representativeId))
        {
            return BadRequest(new { Errors = new List<string> { "Representative id is required." } });
        }
        // New format: GUID in canonical 'D' form (8-4-4-4-12), e.g., 3217dec2-c766-4100-be20-f4d999e60b70
        bool validFormat = Guid.TryParseExact(representativeId, "D", out _);
        if (!validFormat)
        {
            return BadRequest(new { Errors = new List<string> { "Invalid representative id format. Use a GUID like '3217dec2-c766-4100-be20-f4d999e60b70'." } });
        }

        try
        {
            var notifications = await _vesselVisitNotificationService.GetByRepresentative(representativeId);

            if (!notifications.Any())
                return NotFound(new { Errors = new List<string> { "No notifications found for the provided representative." } });

            return Ok(notifications);
        }
        catch (ArgumentException ex)
        {
            // Known validation error from domain layer
            _logger.LogWarning(ex, "Validation error while retrieving notifications for representative {RepresentativeId}", representativeId);
            return BadRequest(new { Errors = new List<string> { ex.Message } });
        }
        catch (Exception ex)
        {
            // Unexpected server error - log full details and return a friendly message
            _logger.LogError(ex, "Unexpected error while retrieving notifications for representative {RepresentativeId}", representativeId);
            return StatusCode(500, new { Errors = new List<string> { "An unexpected error occurred while loading notifications. Please try again later or contact support." } });
        }
    }
    
    /// <summary>
    /// Retrieves Vessel Visit Notifications by Status.
    /// </summary>
    /// <param name="status">The status of the Vessel Visit Notifications.</param>
    /// <returns>A list of Vessel Visit Notifications with the specified status.</returns>
    [HttpGet("status/{status}")]
    public async Task<ActionResult<IEnumerable<VesselVisitNotificationDTO>>> GetByStatus([FromRoute] string status)
    {
        var notifications = await _vesselVisitNotificationService.GetByStatus(status);

        if (!notifications.Any())
            return NotFound();

        return Ok(notifications);
    }

    /// <summary>
    /// Retrieves Vessel Visit Notifications submitted within a specified date range.
    /// </summary>
    /// <param name="start">The start date of the range (inclusive).</param>
    /// <param name="end">The end date of the range (inclusive).</param>
    /// <returns>A list of Vessel Visit Notifications submitted within the specified date range.</returns>
    [HttpGet("submissionDateRange")]
    public async Task<ActionResult<IEnumerable<VesselVisitNotificationDTO>>> GetBySubmissionDateRange(
        [FromQuery] string start, [FromQuery] string end)
    {
        var notifications = await _vesselVisitNotificationService.GetBySubmissionDateRange(start, end);

        if (!notifications.Any())
            return NotFound();

        return Ok(notifications);
    }
    
    /// <summary>
    /// Registers a new Vessel Visit Notification.
    /// </summary>
    /// <param name="createDto">The Vessel Visit Notification data transfer object.</param>
    /// <returns>The created Vessel Visit Notification.</returns>
    [Authorize(Roles = "Admin, ShippingAgentRepresentative")]
    [HttpPost]
    public async Task<ActionResult<VesselVisitNotificationDTO>> Register([FromBody] CreateVesselVisitNotificationDTO createDto)
    {
        // No need for explicit null check; model binding ensures instance

        if (string.IsNullOrWhiteSpace(createDto.VesselIMO))
            return BadRequest(new { Errors = new List<string> { "VesselIMO must be provided." } });

        // Derive representative id from authenticated context (cookie or claim)
        // For now rely on the user-id cookie set by AuthController after Google sign-in.
        var repId = Request.Cookies.ContainsKey("user-id") ? Request.Cookies["user-id"] : null;
        if (string.IsNullOrWhiteSpace(repId))
            return Unauthorized(new { Errors = new List<string> { "Representative authentication is required (missing user-id cookie)." } });

        createDto.ShippingAgentRepresentativeId = repId;

        // Map create DTO to full DTO using the service helper (keeps mapping logic in one place)
        var notificationDto = _vesselVisitNotificationService.MapCreateDtoToFullDto(createDto);

        var (isSuccess, createdNotification, errorMessages) = await _vesselVisitNotificationService.Register(notificationDto);

        if (!isSuccess)
        {
            return BadRequest(new { errorMessages });
        }

        if (createdNotification == null)
        {
            return StatusCode(500, new { Errors = new List<string> { "Failed to create Vessel Visit Notification." } });
        }

        return CreatedAtAction(nameof(GetByVvnId), new { vesselVisitNotificationId = createdNotification.VesselVisitNotificationId }, createdNotification);
    }
    
    /// <summary>
    /// Approves a Vessel Visit Notification.
    /// </summary>
    /// <param name="vesselVisitNotificationId">The ID of the Vessel Visit Notification to approve.</param>
    /// <param name="dockId">The ID of the dock where the vessel will visit.</param>
    /// <param name ="reason">The reason for approval.</param>
    /// <returns>The approved Vessel Visit Notification.</returns>
    [Authorize(Roles = "Admin, PortAuthority")]
    [HttpPut("approve/{vesselVisitNotificationId}/{dockId}/{reason?}")]
    public async Task<ActionResult<VesselVisitNotificationDTO>> ApproveVvn([FromRoute] string vesselVisitNotificationId,
        [FromRoute] string dockId, [FromRoute] string? reason)
    {
        // Derive officer id from authenticated context (cookie or claim)
        var officerId = Request.Cookies.ContainsKey("user-id") ? Request.Cookies["user-id"] : null;
        if (string.IsNullOrWhiteSpace(officerId))
        {
            return Unauthorized(new { Errors = new List<string> { "Port authority authentication is required (missing user-id cookie)." } });
        }

        var errorMessages = new List<string>();
        var reasonValue = string.IsNullOrWhiteSpace(reason) ? string.Empty : reason;
        bool isSuccess = await _vesselVisitNotificationService.Approve(vesselVisitNotificationId, dockId, officerId, reasonValue, errorMessages);

        if (!isSuccess)
        {
            return BadRequest(new { Errors = errorMessages });
        }
        var updatedNotification = await _vesselVisitNotificationService.GetByVvnId(vesselVisitNotificationId);
        return Ok(updatedNotification);
    }
    
    /// <summary>
    /// Rejects a Vessel Visit Notification.
    /// </summary>
    /// <param name="vesselVisitNotificationId">The ID of the Vessel Visit Notification to reject.</param>
    /// <param name="reason">The reason for rejection.</param>
    /// <returns>The rejected Vessel Visit Notification.</returns>
    [Authorize(Roles = "Admin, PortAuthority")]
    [HttpPut("reject/{vesselVisitNotificationId}/{reason}")]
    public async Task<ActionResult<VesselVisitNotificationDTO>> RejectVvn([FromRoute] string vesselVisitNotificationId,
        [FromRoute] string reason)
    {
        // Derive officer id from authenticated context (cookie or claim)
        var officerId = Request.Cookies.ContainsKey("user-id") ? Request.Cookies["user-id"] : null;
        if (string.IsNullOrWhiteSpace(officerId))
        {
            return Unauthorized(new { Errors = new List<string> { "Port authority authentication is required (missing user-id cookie)." } });
        }

        var errorMessages = new List<string>();
        bool isSuccess = await _vesselVisitNotificationService.Reject(vesselVisitNotificationId, officerId, reason, errorMessages);

        if (!isSuccess)
        {
            if (errorMessages.Contains("Not found"))
                return NotFound(new { Errors = errorMessages });
            return BadRequest(new { Errors = errorMessages });
        }
        var updatedNotification = await _vesselVisitNotificationService.GetByVvnId(vesselVisitNotificationId);
        return Ok(updatedNotification);
    }
    
    /// <summary>
    /// Updates an existing Vessel Visit Notification.
    /// </summary>
    /// <param name="vesselVisitNotificationId">The ID of the Vessel Visit Notification to update.</param>
    /// <param name="notificationDto">The updated Vessel Visit Notification data transfer object.</param>
    /// <returns>The updated Vessel Visit Notification.</returns>
    [Authorize(Roles = "Admin, ShippingAgentRepresentative")]
    [HttpPut("update/{vesselVisitNotificationId}")]
    public async Task<ActionResult<VesselVisitNotificationDTO>> Update([FromRoute] string vesselVisitNotificationId,
        [FromBody] VesselVisitNotificationDTO notificationDto)
    {
        var errorMessages = new List<string>();
        bool isSuccess = await _vesselVisitNotificationService.Update(vesselVisitNotificationId, notificationDto, errorMessages);

        if (!isSuccess)
        {
            if (errorMessages.Contains("Not found"))
                return NotFound(new { Errors = errorMessages });
            return BadRequest(new { Errors = errorMessages });
        }

        var idToFetch = !string.IsNullOrWhiteSpace(notificationDto.VesselVisitNotificationId)
            ? notificationDto.VesselVisitNotificationId
            : vesselVisitNotificationId;

        var updatedNotification = await _vesselVisitNotificationService.GetByVvnId(idToFetch);
        return Ok(updatedNotification);
    }
    
    /// <summary>
    /// Retrieves Approved Vessel Visit Notifications submitted within a specified date range,
    /// grouped by AssignedDock and returned as DockVvnsGroupDTO objects.
    /// </summary>
    /// <param name="start">The start date (inclusive)</param>
    /// <param name="end">The end date (inclusive)</param>
    [HttpGet("approvedBySubmissionDateRangeGroupedByDock")]
    public async Task<ActionResult<IEnumerable<DockVvnsGroupDTO>>> GetApprovedGroupedByDock(
        [FromQuery] string start, [FromQuery] string end)
    {
        try
        {
            var grouped = await _vesselVisitNotificationService.GetApprovedBySubmissionDateRangeGroupedByDockDto(start, end);

            if (grouped == null || !grouped.Any())
                return NotFound();

            return Ok(grouped);
        }
        catch (ArgumentException ex)
        {
            _logger.LogWarning(ex, "Invalid date range provided: {Start} - {End}", start, end);
            return BadRequest(new { Errors = new List<string> { ex.Message } });
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Unexpected error while grouping approved VVNs by dock for range {Start} - {End}", start, end);
            return StatusCode(500, new { Errors = new List<string> { "An unexpected error occurred while processing the request." } });
        }
    }

    /// <summary>
    /// INTERNAL USE ONLY - For OEM Module Backend-to-Backend Communication.
    /// Returns all Vessel Visit Notifications without user authentication requirement.
    /// This endpoint is protected by API Key validation (X-Internal-Api-Key header).
    /// Only the OEM (Operation Execution Management) module should have access to this endpoint.
    /// </summary>
    /// <returns>A list of all Vessel Visit Notifications.</returns>
    [AllowAnonymous]
    [HttpGet("internal")]
    public async Task<ActionResult<IEnumerable<VesselVisitNotificationDTO>>> GetAllInternal()
    {
        // Validate internal API key for backend-to-backend communication
        var configuredKey = _configuration?["InternalApiKey"];
        if (string.IsNullOrWhiteSpace(configuredKey))
        {
            _logger.LogError("InternalApiKey not configured - internal endpoint is not secure!");
            return StatusCode(500, new { Errors = new List<string> { "Internal API configuration error" } });
        }

        if (!Request.Headers.TryGetValue("X-Internal-Api-Key", out var providedKey) || providedKey != configuredKey)
        {
            _logger.LogWarning("Unauthorized access attempt to internal endpoint from {IP}", HttpContext.Connection.RemoteIpAddress);
            return Unauthorized(new { Errors = new List<string> { "Invalid or missing internal API key" } });
        }

        _logger.LogInformation("Internal API call: Getting all VVNs for OEM module from {IP}", HttpContext.Connection.RemoteIpAddress);
        var notifications = await _vesselVisitNotificationService.GetAll();
        return Ok(notifications);
    }


}
