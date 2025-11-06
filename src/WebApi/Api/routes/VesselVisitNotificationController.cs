using Microsoft.AspNetCore.Mvc;
using Microsoft.Extensions.Logging;
using Application.Services;
using DataModel.DTO;

namespace Api.routes;

/// <summary>
/// Controller for managing Vessel Visit Notifications.
/// </summary>
[Route("api/[controller]")]
[ApiController]
public class VesselVisitNotificationController : ControllerBase
{
    /// <summary>
    /// Service for handling Vessel Visit Notification operations.
    /// </summary>
    private readonly VesselVisitNotificationService _vesselVisitNotificationService;
    private readonly ILogger<VesselVisitNotificationController> _logger;

    /// <summary>
    /// Constructor for VesselVisitNotificationController.
    /// </summary>
    public VesselVisitNotificationController(VesselVisitNotificationService vesselVisitNotificationService, ILogger<VesselVisitNotificationController> logger)
    {
        _vesselVisitNotificationService = vesselVisitNotificationService;
        _logger = logger;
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

        if (notifications == null || !notifications.Any())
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
        // Validate input: required, allow letters/digits/hyphen, and max length 15 (match examples like REP-123)
        if (string.IsNullOrWhiteSpace(representativeId))
        {
            return BadRequest(new { Errors = new List<string> { "Representative id is required." } });
        }

        // Accept A-Z, a-z, 0-9 and hyphen '-', common in ids like REP-123 or REP-UNKNOWN
        bool validFormat = representativeId.Length <= 15 && System.Text.RegularExpressions.Regex.IsMatch(representativeId, "^[A-Za-z0-9-]+$");
        if (!validFormat)
        {
            return BadRequest(new { Errors = new List<string> { "Invalid representative id format. Use up to 15 characters: letters, digits or hyphen (e.g., REP-123)." } });
        }

        try
        {
            var notifications = await _vesselVisitNotificationService.GetByRepresentative(representativeId);

            if (notifications == null || !notifications.Any())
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

        if (notifications == null || !notifications.Any())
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

        if (notifications == null || !notifications.Any())
            return NotFound();

        return Ok(notifications);
    }
    
    /// <summary>
    /// Registers a new Vessel Visit Notification.
    /// </summary>
    /// <param name="createDto">The Vessel Visit Notification data transfer object.</param>
    /// <returns>The created Vessel Visit Notification.</returns>
    [HttpPost]
    public async Task<ActionResult<VesselVisitNotificationDTO>> Register([FromBody] CreateVesselVisitNotificationDTO createDto)
    {
        // Basic null/required validation
        if (createDto == null)
            return BadRequest(new { Errors = new List<string> { "Request body is required." } });

        if (string.IsNullOrWhiteSpace(createDto.VesselIMO))
            return BadRequest(new { Errors = new List<string> { "VesselIMO must be provided." } });

        if (string.IsNullOrWhiteSpace(createDto.ShippingAgentRepresentativeId))
            return BadRequest(new { Errors = new List<string> { "ShippingAgentRepresentativeId must be provided." } });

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
    /// <param name="officerId">The ID of the officer approving the notification.</param>
    /// <param name="notificationDto">The Vessel Visit Notification data transfer object.</param>
    /// <returns>The approved Vessel Visit Notification.</returns>
    [HttpPut("approve/{vesselVisitNotificationId}/{dockId}/{officerId}")]
    public async Task<ActionResult<VesselVisitNotificationDTO>> ApproveVvn([FromRoute] string vesselVisitNotificationId, 
        [FromRoute] string dockId, [FromRoute] string officerId,
        [FromBody] VesselVisitNotificationDTO notificationDto)
    {
        var errorMessages = new List<string>();
        bool isSuccess = await _vesselVisitNotificationService.Approve(vesselVisitNotificationId, dockId, officerId, errorMessages);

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
    /// Rejects a Vessel Visit Notification.
    /// </summary>
    /// <param name="vesselVisitNotificationId">The ID of the Vessel Visit Notification to reject.</param>
    /// <param name="officerId">The ID of the officer rejecting the notification.</param>
    /// <param name="reason">The reason for rejection.</param>
    /// <param name="notificationDto">The Vessel Visit Notification data transfer object.</param>
    /// <returns>The rejected Vessel Visit Notification.</returns>
    [HttpPut("reject/{vesselVisitNotificationId}/{officerId}/{reason}")]
    public async Task<ActionResult<VesselVisitNotificationDTO>> RejectVvn([FromRoute] string vesselVisitNotificationId, 
        [FromRoute] string officerId, [FromRoute] string reason,
        [FromBody] VesselVisitNotificationDTO notificationDto)
    {
        var errorMessages = new List<string>();
        bool isSuccess = await _vesselVisitNotificationService.Reject(vesselVisitNotificationId, officerId, reason, errorMessages);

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
    /// Updates an existing Vessel Visit Notification.
    /// </summary>
    /// <param name="vesselVisitNotificationId">The ID of the Vessel Visit Notification to update.</param>
    /// <param name="notificationDto">The updated Vessel Visit Notification data transfer object.</param>
    /// <returns>The updated Vessel Visit Notification.</returns>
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
    
    

}