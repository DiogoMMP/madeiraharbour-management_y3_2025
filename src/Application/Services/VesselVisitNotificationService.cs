using DataModel.DTO;
using DataModel.Mapper;
using Domain.Model.Dock.Entities;
using Domain.Model.Dock.ValueObjects;
using Domain.Model.PortAuthorityOfficer.Entities;
using Domain.Model.ShippingAgentRepresentative.ValueObjects;
using Domain.Model.Vessel.ValueObjects;
using Domain.Model.VesselVisitNotification.Entities;
using Domain.Model.VesselVisitNotification.ValueObjects;
using Domain.Repository;

namespace Application.Services;

/// <summary>
/// Service class for managing Vessel Visit Notifications
/// </summary>  
public class VesselVisitNotificationService
{
    /// <summary>
    /// Repository for accessing Vessel Visit Notification data
    /// </summary>
    private readonly IVesselVisitNotificationRepository _vvnRepository;

    /// <summary>
    /// Repository for accessing Vessel data
    /// </summary>
    private readonly IVesselRepository _vesselRepository;

    /// <summary>
    /// Repository for accessing Dock data
    /// </summary>
    private readonly IDockRepository _dockRepository;

    /// <summary>
    /// Repository for accessing Port Authority Officer data
    /// </summary>
    private readonly IPortAuthorityOfficerRepository _portAuthorityOfficerRepository;

    /// <summary>
    /// Repository for accessing Shipping Agent Representative data
    /// </summary>
    private readonly IShippingAgentRepresentativeRepository _representativeRepository;

    /// <summary>
    /// Mapper for Vessel Visit Notification entities and DTOs
    /// </summary>
    private readonly VesselVisitNotificationMapper _vvnMapper;

    /// <summary>
    /// Constructor to initialize the service with required repositories and mapper
    /// </summary>
    /// <param name="vvnRepository">Repository for Vessel Visit Notification data</param>
    /// <param name="vesselRepository">Repository for Vessel data</param>
    /// <param name="dockRepository">Repository for Dock data</param>
    /// <param name="portAuthorityOfficerRepository">Repository for Port Authority Officer data</param>
    /// <param name="shippingAgentRepresentativeRepository">Repository for Shipping Agent Representative data</param>
    /// <param name="vvnMapper">Mapper for Vessel Visit Notification entities and DTOs</param>
    public VesselVisitNotificationService(IVesselVisitNotificationRepository vvnRepository,
        IVesselRepository vesselRepository, IDockRepository dockRepository,
        IPortAuthorityOfficerRepository portAuthorityOfficerRepository,
        IShippingAgentRepresentativeRepository shippingAgentRepresentativeRepository,
        VesselVisitNotificationMapper vvnMapper)
    {
        _vvnRepository = vvnRepository;
        _vesselRepository = vesselRepository;
        _dockRepository = dockRepository;
        _portAuthorityOfficerRepository = portAuthorityOfficerRepository;
        _representativeRepository = shippingAgentRepresentativeRepository;
        _vvnMapper = vvnMapper;
    }

    /// <summary>
    /// Retrieves all Vessel Visit Notifications and converts them to DTOs
    /// </summary>
    /// <returns>A collection of VesselVisitNotificationDTOs</returns>  
    public async Task<IEnumerable<VesselVisitNotificationDTO>> GetAll()
    {
        IEnumerable<VesselVisitNotification> vvns = await _vvnRepository.GetAllAsync();

        IEnumerable<VesselVisitNotificationDTO> vvnsDto = _vvnMapper.ToDto(vvns);

        return vvnsDto;
    }

    /// <summary>
    /// Retrieves a Vessel Visit Notification by its VesselVisitNotificationId and converts it to a DTO
    /// </summary>
    /// <param name="id">The VesselVisitNotificationId of the notification to retrieve</param>
    /// <returns>The VesselVisitNotificationDTO if found, otherwise null</returns>  
    public async Task<VesselVisitNotificationDTO?> GetByVvnId(string id)
    {
        try
        {
            var idVo = VesselVisitNotificationId.Parse(id);
            VesselVisitNotification? vvn = await _vvnRepository.GetByNotificationIdAsync(idVo);

            if (vvn == null)
                return null;

            VesselVisitNotificationDTO vvnDto = _vvnMapper.ToDto(vvn);

            return vvnDto;
        }
        catch (ArgumentException ex)
        {
            Console.WriteLine($"Invalid VesselVisitNotificationId provided: {ex.Message}");
            return null;
        }
    }

    /// <summary>
    /// Retrieves Vessel Visit Notifications by vessel IMO and converts them to DTOs
    /// </summary>
    /// <param name="vesselImo">The IMO of the vessel</param>
    /// <returns>A collection of VesselVisitNotificationDTOs</returns>
    public async Task<IEnumerable<VesselVisitNotificationDTO>> GetByVessel(string vesselImo)
    {
        var vesselImoVo = new IMO(vesselImo);
        IEnumerable<VesselVisitNotification> vvns = await _vvnRepository.GetByVesselAsync(vesselImoVo);

        IEnumerable<VesselVisitNotificationDTO> vvnsDto = _vvnMapper.ToDto(vvns);

        return vvnsDto;
    }

    /// <summary>
    /// Retrieves Vessel Visit Notifications by Shipping Agent Representative and converts them to DTOs
    /// </summary>
    /// <param name="representativeId">The ID of the Shipping Agent Representative</param>
    /// <returns>A collection of VesselVisitNotificationDTOs</returns>  
    public async Task<IEnumerable<VesselVisitNotificationDTO>> GetByRepresentative(string representativeId)
    {
        try
        {
            // Validate and create value object (will throw ArgumentException on invalid format)
            var representativeIdVo = new ShippingAgentRepresentativeId(representativeId);

            IEnumerable<VesselVisitNotification> vvns =
                await _vvnRepository.GetByRepresentativeAsync(representativeIdVo);

            IEnumerable<VesselVisitNotificationDTO> vvnsDto = _vvnMapper.ToDto(vvns);

            return vvnsDto;
        }
        catch (ArgumentException ex)
        {
            // Input invalid -> log and return empty result so controller can return 400/404 friendly message
            Console.WriteLine($"GetByRepresentative: invalid representativeId '{representativeId}': {ex.Message}");
            return Enumerable.Empty<VesselVisitNotificationDTO>();
        }
        catch (Exception ex)
        {
            // Unexpected repository/mapper error: log details and return empty set to avoid leaking stack traces to clients
            Console.WriteLine($"GetByRepresentative: unexpected error for representativeId '{representativeId}': {ex}");
            return Enumerable.Empty<VesselVisitNotificationDTO>();
        }
    }

    /// <summary>
    /// Retrieves Vessel Visit Notifications by status and converts them to DTOs
    /// </summary>
    /// <param name="status">The status of the Vessel Visit Notifications</param>
    /// <returns>A collection of VesselVisitNotificationDTOs</returns>
    public async Task<IEnumerable<VesselVisitNotificationDTO>> GetByStatus(string status)
    {
        if (!Enum.TryParse<VVNStatus>(status, true, out var statusEnum))
        {
            throw new ArgumentException($"Invalid VVNStatus value: '{status}'");
        }

        IEnumerable<VesselVisitNotification> vvns = await _vvnRepository.GetByStatusAsync(statusEnum);

        IEnumerable<VesselVisitNotificationDTO> vvnsDto = _vvnMapper.ToDto(vvns);

        return vvnsDto;
    }

    /// <summary>
    /// Retrieves Vessel Visit Notifications submitted within a specified date range and converts them to DTOs
    /// </summary>
    /// <param name="start">The start date of the range (inclusive)</param>
    /// <param name="end">The end date of the range (inclusive)</param>
    /// <returns>A collection of VesselVisitNotificationDTOs</returns>
    public async Task<IEnumerable<VesselVisitNotificationDTO>> GetBySubmissionDateRange(string start, string end)
    {
        if (!DateTime.TryParse(start, out var startDate))
        {
            throw new ArgumentException($"Invalid start date format: '{start}'");
        }

        if (!DateTime.TryParse(end, out var endDate))
        {
            throw new ArgumentException($"Invalid end date format: '{end}'");
        }

        IEnumerable<VesselVisitNotification> vvns =
            await _vvnRepository.GetBySubmissionDateRangeAsync(startDate, endDate);

        IEnumerable<VesselVisitNotificationDTO> vvnsDto = _vvnMapper.ToDto(vvns);

        return vvnsDto;
    }

    /// <summary>
    /// Registers a new Vessel Visit Notification after validating the input DTO.
    /// </summary>
    /// <param name="vvnDto">The VesselVisitNotificationDTO to register</param>
    /// <returns>A tuple indicating success, the created DTO if successful, and a list of error messages if any</returns>
    public async Task<(bool IsSuccess, VesselVisitNotificationDTO? VVN, List<string> ErrorMessages)> Register(
        VesselVisitNotificationDTO vvnDto)
    {
        var errorMessages = new List<string>();

        // If DTO doesn't include an ID, ask repository for the next sequence number for the port/year
        if (string.IsNullOrWhiteSpace(vvnDto.VesselVisitNotificationId))
        {
            // Repository now provides the next sequence for current year across all ports.
            int nextSeq;
            try
            {
                nextSeq = await _vvnRepository.GetNextVvnSequenceNumberAsync();
            }
            catch (Exception ex)
            {
                errorMessages.Add($"Failed to obtain next VVN sequence from repository: {ex.Message}");
                return (false, null, errorMessages);
            }

            int year = DateTime.UtcNow.Year;
            var newId = VesselVisitNotificationId.Create(year, "APRAM", nextSeq);
            vvnDto.VesselVisitNotificationId = newId.Value;
        }

        // Validate provided/generated id
        try
        {
            var _ = VesselVisitNotificationId.Parse(vvnDto.VesselVisitNotificationId);
        }
        catch (FormatException ex)
        {
            errorMessages.Add(ex.Message);
            return (false, null, errorMessages);
        }

        // Quick validation: ensure required fields are present before hitting repositories that may be empty in tests
        if (string.IsNullOrWhiteSpace(vvnDto.VesselIMO))
        {
            errorMessages.Add("VesselIMO must be provided.");
            return (false, null, errorMessages);
        }

        if (string.IsNullOrWhiteSpace(vvnDto.ShippingAgentRepresentativeId))
        {
            errorMessages.Add("ShippingAgentRepresentativeId must be provided.");
            return (false, null, errorMessages);
        }

        try
        {
            if (await _vvnRepository.NotificationExists(
                    VesselVisitNotificationId.Parse(vvnDto.VesselVisitNotificationId)))
            {
                errorMessages.Add(
                    $"A Vessel Visit Notification with the ID '{vvnDto.VesselVisitNotificationId}' already exists.");
            }
        }
        catch (ArgumentException ex)
        {
            // Shouldn't happen because we validated above, but be defensive
            errorMessages.Add(ex.Message);
        }

        // Vessel validation
        var allVessels = await _vesselRepository.GetAllVtList();
        var selectedVessel = allVessels
            .FirstOrDefault(v => v.GetVesselImo().Value.Equals(vvnDto.VesselIMO, StringComparison.OrdinalIgnoreCase));

        if (selectedVessel == null)
        {
            errorMessages.Add($"The assigned vessel '{vvnDto.VesselIMO}' does not exist.");
            return (false, null, errorMessages);
        }

        // Port Authority Officer validation
        // Port Authority Officer is optional at registration; will be assigned when approving/rejecting.
        PortAuthorityOfficer? selectedOfficer = null;
        if (!string.IsNullOrWhiteSpace(vvnDto.PortAuthorityOfficerId))
        {
            var allOfficers = await _portAuthorityOfficerRepository.GetOfficersAsync();
            selectedOfficer = allOfficers
                .FirstOrDefault(o => string.Equals(o.GetPortAuthorityOfficerId().Value, vvnDto.PortAuthorityOfficerId,
                    StringComparison.OrdinalIgnoreCase));

            if (selectedOfficer == null)
            {
                // don't fail registration if PAO not found; just warn and continue with null
                errorMessages.Add(
                    $"Warning: The assigned Port Authority Officer '{vvnDto.PortAuthorityOfficerId}' does not exist. PAO will be left unassigned.");
            }
        }

        // Representative validation
        var allRepresentatives = await _representativeRepository.GetRepresentativesAsync();
        var selectedRepresentative = allRepresentatives
            .FirstOrDefault(r => string.Equals(r.GetShippingAgentRepresentativeId().Value,
                vvnDto.ShippingAgentRepresentativeId, StringComparison.OrdinalIgnoreCase));

        if (selectedRepresentative == null)
        {
            errorMessages.Add(
                $"The assigned Shipping Agent Representative '{vvnDto.ShippingAgentRepresentativeId}' does not exist.");
            return (false, null, errorMessages);
        }

        if (errorMessages.Any())
        {
            return (false, null, errorMessages);
        }

        try
        {
            VesselVisitNotification vvn =
                _vvnMapper.ToDomain(vvnDto, selectedVessel, selectedOfficer, selectedRepresentative, null)!;

            VesselVisitNotification createdVvn = await _vvnRepository.Register(vvn);
            VesselVisitNotificationDTO createdVvnDto = _vvnMapper.ToDto(createdVvn);

            return (true, createdVvnDto, errorMessages);
        }
        catch (Exception ex)
        {
            errorMessages.Add($"An error occurred while creating the Vessel Visit Notification: {ex.Message}");
            return (false, null, errorMessages);
        }
    }

    /// <summary>
    /// Maps a CreateVesselVisitNotificationDTO to a full VesselVisitNotificationDTO.
    /// </summary>
    public VesselVisitNotificationDTO MapCreateDtoToFullDto(CreateVesselVisitNotificationDTO createDto)
    {
        // Construct full DTO with creation-only values; fields that must be null/empty on creation
        // are intentionally left null or empty and will be set later by domain operations.
        return new VesselVisitNotificationDTO
        {
            VesselVisitNotificationId = string.Empty,
            // allow client-requested initial status, otherwise default to Submitted
            VVNStatus = createDto.VvnStatus,
            CrewManifest = createDto.CrewManifest,
            DateArrival = createDto.DateArrival,
            DateDeparture = createDto.DateDeparture,
            Reason = null,
            Decisions = new List<string>(),
            CargoManifest = createDto.CargoManifest,
            PortAuthorityOfficerId = null,
            VesselIMO = createDto.VesselIMO,
            ShippingAgentRepresentativeId = createDto.ShippingAgentRepresentativeId,
            AssignedDock = null
        };
    }

    /// <summary>
    /// Approve a Vessel Visit Notification: officer assigns a dock and records an approval decision.
    /// </summary>
    public async Task<bool> Approve(string vvnId, string dockId, string officerId, string reason,
        List<string> errorMessages)
    {
        // Validate VVN id
        VesselVisitNotificationId idVo;
        try
        {
            idVo = VesselVisitNotificationId.Parse(vvnId);
        }
        catch (ArgumentException ex)
        {
            errorMessages.Add(ex.Message);
            return false;
        }

        // Load existing VVN
        var existing = await _vvnRepository.GetByNotificationIdAsync(idVo);
        if (existing == null)
        {
            errorMessages.Add("Vessel Visit Notification not found.");
            return false;
        }

        // Validate dock
        DockId dockIdVo;
        try
        {
            dockIdVo = DockId.Create(dockId);
        }
        catch (ArgumentException ex)
        {
            errorMessages.Add(ex.Message);
            return false;
        }

        var dock = await _dockRepository.GetDockByDockIdAsync(dockIdVo);
        if (dock == null)
        {
            errorMessages.Add($"Dock '{dockId}' not found.");
            return false;
        }

        var found = false;
        // Find if the vessel as a compatible type for the dock
        foreach (var vesselType in dock.VesselTypes)
        {
            if (vesselType.VesselTypeName.Value.Equals(existing.GetVessel().GetVesselType().VesselTypeName.Value,
                    StringComparison.OrdinalIgnoreCase))
            {
                found = true;
                break;
            }
        }

        if (!found)
        {
            errorMessages.Add(
                $"Dock '{dockId}' is not compatible with vessel type '{existing.GetVessel().GetVesselType().VesselTypeName.Value}'.");
            return false;
        }

        // NEW: Check if the dock is already attributed to another VVN and if dates overlap
        // Only perform this check when the current VVN is in Submitted state (i.e., being approved now)
        if (existing.GetStatus() == VVNStatus.Submitted)
        {
            if (!await CheckVvnDatesDock(dockId, errorMessages, existing, dock)) return false;
        }

        // Validate officer
        var officer = await _portAuthorityOfficerRepository.GetOfficerByIdAsync(officerId);
        if (officer == null)
        {
            try
            {
                var available = (await _portAuthorityOfficerRepository.GetOfficersAsync())
                    .Select(o => o.GetPortAuthorityOfficerId().Value).ToList();
                errorMessages.Add(
                    $"Port Authority Officer '{officerId}' not found. Available officers: {string.Join(", ", available)}");
            }
            catch
            {
                errorMessages.Add($"Port Authority Officer '{officerId}' not found.");
            }

            return false;
        }

        // Validate reason (optional for approval, but if provided must be valid)
        Reason reasonVo;
        if (!string.IsNullOrWhiteSpace(reason))
        {
            reasonVo = new Reason(reason);
        }
        else
        {
            reasonVo = new Reason("Approved!");
        }

        // Update domain: set status to Approved, assign dock, store reason, add decision
        existing.UpdateStatus(VVNStatus.Approved);
        // Assign dock and mark approved
        existing.AssignDock(dock);
        // Assign the performing officer to the VVN (domain expects PAO present for decisions)
        existing.AssignPortAuthorityOfficer(officer);
        // Update reason if provided
        existing.UpdateReason(reasonVo);
        // Update the assigned dock for the vessel 
        existing.Vessel.UpdateVesselDock(dock);
        // Add decision
        var decision =
            new Decision(
                new Domain.Model.PortAuthorityOfficer.ValueObjects.PortAuthorityOfficerId(
                    officer.GetPortAuthorityOfficerId().Value!), DateTimeOffset.UtcNow, VVNStatus.Approved, reasonVo);
        var decisions = existing.GetDecisions();
        decisions.Add(decision);
        existing.UpdateDecisions(decisions);

        var updated = await _vvnRepository.Update(idVo, existing, errorMessages);
        if (updated != null)
        {
            await _vesselRepository.UpdateVessel(existing.GetVessel(), existing.GetVessel().GetVesselImo(), errorMessages);
        }
        return updated != null;
    }

    /// <summary>
    /// Checks for overlapping Vessel Visit Notifications assigned to the same dock.
    /// </summary>
    /// <param name="dockId">
    /// The ID of the dock to check for overlapping VVNs
    /// </param>
    /// <param name="errorMessages">
    /// A list to populate with error messages if overlaps are found
    /// </param>
    /// <param name="existing">
    /// The existing Vessel Visit Notification being approved
    /// </param>
    /// <param name="dock">
    /// The dock entity being assigned
    /// </param>
    /// <returns></returns>
    private async Task<bool> CheckVvnDatesDock(string dockId, List<string> errorMessages, VesselVisitNotification existing, Dock dock)
    {
        try
        {
            var allVvns = await _vvnRepository.GetAllAsync();

            var newArrival = new DateTime(existing.GetDateArrival().Year, existing.GetDateArrival().Month,
                existing.GetDateArrival().Day);
            var newDeparture = new DateTime(existing.GetDateDeparture().Year, existing.GetDateDeparture().Month,
                existing.GetDateDeparture().Day);

            var overlappingVvns = new List<string>();

            foreach (var v in allVvns)
            {
                // Only consider VVNs that are already Approved (they effectively occupy a dock/time window)
                try
                {
                    if (v.GetStatus() != VVNStatus.Approved)
                        continue;
                }
                catch
                {
                    // defensive: if status not accessible, skip
                    continue;
                }

                // Skip the VVN we are approving (it may already be in the list)
                try
                {
                    if (v.GetVesselVisitNotificationId().Value == existing.GetVesselVisitNotificationId().Value)
                        continue;
                }
                catch
                {
                    // defensive: if id not accessible, skip
                    continue;
                }

                var assigned = v.GetDock();
                if (assigned == null) continue;

                // Compare dock ids (case-insensitive)
                try
                {
                    if (!string.Equals(assigned.GetDockId().Value, dock.GetDockId().Value,
                            StringComparison.OrdinalIgnoreCase))
                        continue;
                }
                catch
                {
                    continue;
                }

                // Convert existing VVN dates
                DateTime existArrival;
                DateTime existDeparture;
                try
                {
                    existArrival = new DateTime(v.GetDateArrival().Year, v.GetDateArrival().Month,
                        v.GetDateArrival().Day);
                    existDeparture = new DateTime(v.GetDateDeparture().Year, v.GetDateDeparture().Month,
                        v.GetDateDeparture().Day);
                }
                catch
                {
                    // If dates are invalid/unreadable, skip this VVN (defensive)
                    continue;
                }

                // Check overlap: NOT (existingDeparture < newArrival || newDeparture < existingArrival)
                if (!(existDeparture < newArrival || newDeparture < existArrival))
                {
                    overlappingVvns.Add(
                        $"{v.GetVesselVisitNotificationId().Value} ({existArrival:yyyy-MM-dd} to {existDeparture:yyyy-MM-dd})");
                }
            }

            if (overlappingVvns.Any())
            {
                errorMessages.Add(
                    $"Dock '{dockId}' is already assigned to overlapping VVN(s): {string.Join(", ", overlappingVvns)}");
                return false;
            }
        }
        catch (Exception ex)
        {
            // Non-fatal: if repository query fails, add a warning and continue to avoid blocking approval for unrelated failures
            errorMessages.Add($"Warning: failed to validate dock availability: {ex.Message}");
        }

        return true;
    }

    /// <summary>
    /// Reject a Vessel Visit Notification: officer provides a reason and a rejection decision is recorded.
    /// </summary>
    public async Task<bool> Reject(string vvnId, string officerId, string reasonText, List<string> errorMessages)
    {
        // Validate VVN id
        VesselVisitNotificationId idVo;
        try
        {
            idVo = VesselVisitNotificationId.Parse(vvnId);
        }
        catch (ArgumentException ex)
        {
            errorMessages.Add(ex.Message);
            return false;
        }

        // Load existing VVN
        var existing = await _vvnRepository.GetByNotificationIdAsync(idVo);
        if (existing == null)
        {
            errorMessages.Add("Vessel Visit Notification not found.");
            return false;
        }

        // Validate officer
        var officer = await _portAuthorityOfficerRepository.GetOfficerByIdAsync(officerId);
        if (officer == null)
        {
            try
            {
                var available = (await _portAuthorityOfficerRepository.GetOfficersAsync())
                    .Select(o => o.GetPortAuthorityOfficerId().Value).ToList();
                errorMessages.Add(
                    $"Port Authority Officer '{officerId}' not found. Available officers: {string.Join(", ", available)}");
            }
            catch
            {
                errorMessages.Add($"Port Authority Officer '{officerId}' not found.");
            }

            return false;
        }

        // Validate reason
        Reason reason;
        if (!string.IsNullOrWhiteSpace(reasonText))
        {
            try
            {
                reason = new Reason(reasonText);
            }
            catch (ArgumentException ex)
            {
                errorMessages.Add($"Invalid reason: {ex.Message}");
                return false;
            }
        }
        else
        {
            reason = new Reason("Disapproved!");
        }


        // Update domain: set status to Rejected, store reason, add decision
        // Assign the performing officer to the VVN then set status and reason
        existing.AssignPortAuthorityOfficer(officer);
        existing.UpdateStatus(VVNStatus.Rejected);
        existing.UpdateReason(reason);

        var decision =
            new Decision(
                new Domain.Model.PortAuthorityOfficer.ValueObjects.PortAuthorityOfficerId(
                    officer.GetPortAuthorityOfficerId().Value!), DateTimeOffset.UtcNow, VVNStatus.Rejected, reason);
        var decisions = existing.GetDecisions();
        decisions.Add(decision);
        existing.UpdateDecisions(decisions);

        var updated = await _vvnRepository.Update(idVo, existing, errorMessages);
        return updated != null;
    }

    /// <summary>
    /// Updates an existing Vessel Visit Notification with the provided DTO data.
    /// </summary>
    /// <param name="vvnId">The ID of the Vessel Visit Notification to update</param>
    /// <param name="dto">The DTO containing the updated data</param>
    /// <param name="errorMessages">A list to populate with error messages, if any</param>
    /// <returns>True if the update was successful, otherwise false</returns>
    public async Task<bool> Update(string vvnId, VesselVisitNotificationDTO dto, List<string> errorMessages)
    {
        // Validate VVN id
        VesselVisitNotificationId idVo;
        try
        {
            idVo = VesselVisitNotificationId.Parse(vvnId);
        }
        catch (ArgumentException ex)
        {
            errorMessages.Add(ex.Message);
            return false;
        }

        // Load existing VVN
        var existing = await _vvnRepository.GetByNotificationIdAsync(idVo);
        if (existing == null)
        {
            errorMessages.Add("Vessel Visit Notification not found.");
            return false;
        }

        // Optional: resolve assigned dock if provided in DTO
        Domain.Model.Dock.Entities.Dock? dock = null;
        if (!string.IsNullOrWhiteSpace(dto.AssignedDock))
        {
            // validate dock id format
            DockId dockIdVo;
            try
            {
                dockIdVo = DockId.Create(dto.AssignedDock);
            }
            catch (ArgumentException ex)
            {
                errorMessages.Add(ex.Message);
                return false;
            }

            dock = await _dockRepository.GetDockByDockIdAsync(dockIdVo);
            if (dock == null)
            {
                errorMessages.Add($"Dock '{dto.AssignedDock}' not found.");
                return false;
            }
        }

        // Apply updates to domain using mapper (will update dates, reason, decisions, crew/cargo manifests and assign dock if provided)
        try
        {
            _vvnMapper.UpdateToDomain(existing, dto, dock);
        }
        catch (Exception ex)
        {
            errorMessages.Add($"Failed to map update to domain: {ex.Message}");
            return false;
        }

        // Persist changes
        var updated = await _vvnRepository.Update(idVo, existing, errorMessages);
        return updated != null;
    }

    /// <summary>
    /// Retrieves Vessel Visit Notifications submitted within a specified date range
    /// and groups them by AssignedDock. Uses the existing GetBySubmissionDateRange method
    /// (which already returns the relevant VVNs for the provided dates).
    /// Returns a collection of DockVvnsGroupDTO.
    /// </summary>
    /// <param name="start">The start date of the range (inclusive)</param>
    /// <param name="end">The end date of the range (inclusive)</param>
    /// <returns>A collection of DockVvnsGroupDTO with dock id and lists of VesselVisitNotificationDTOs</returns>
    public async Task<IEnumerable<DockVvnsGroupDTO>> GetApprovedBySubmissionDateRangeGroupedByDockDto(string start, string end)
    {
        // Reuse existing method to validate and fetch VVNs in range (may throw ArgumentException on invalid dates)
        IEnumerable<VesselVisitNotificationDTO> vvnsDto = await GetBySubmissionDateRange(start, end);

        // Group by AssignedDock; if AssignedDock is null/empty use 'Unassigned'
        var grouped = vvnsDto
            .GroupBy(v => string.IsNullOrWhiteSpace(v.AssignedDock) ? "Unassigned" : v.AssignedDock)
            .Select(g => new DockVvnsGroupDTO(g.Key, g.ToList()))
            .ToList();

        return grouped;
    }
}