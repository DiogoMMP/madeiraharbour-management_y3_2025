namespace DataModel.Mapper;

using System;
using System.Collections.Generic;
using System.Linq;
using DTO;
using Domain.Factories;
using Domain.Model.VesselVisitNotification.Entities;
using Domain.Model.VesselVisitNotification.ValueObjects;
using Domain.Model.Vessel.Entities;
using Domain.Model.ShippingAgentRepresentative.Entities;
using Domain.Model.PortAuthorityOfficer.ValueObjects;
using Model;
using Domain.Model.Dock.Entities;
using Domain.Model.PortAuthorityOfficer.Entities;

/// <summary>
/// Mapper class for converting between VesselVisitNotification domain entities, data models, and DTOs.
/// </summary>
public class VesselVisitNotificationMapper
{
    /// <summary>
    /// Factory for creating VesselVisitNotification domain entities.
    /// </summary>
    private readonly IVesselVisitNotificationFactory _vvnFactory;

    // mappers and factories used by this mapper
    private readonly CrewMemberMapper _crewMemberMapper;
    private readonly CrewManifestMapper _crewManifestMapper;
    private readonly CargoManifestMapper _cargoManifestMapper;
    private readonly PortAuthorityOfficerMapper _portAuthorityOfficerMapper;
    private readonly VesselMapper _vesselMapper;
    private readonly DockMapper _dockMapper;
    private readonly ShippingAgentRepresentativeMapper _shippingAgentRepresentativeMapper;

    /// <summary>
    /// Constructor for VesselVisitNotificationMapper.
    /// Accepts mappers for nested conversions instead of performing them inline.
    /// </summary>
    public VesselVisitNotificationMapper(
        IVesselVisitNotificationFactory vvnFactory,
        CrewMemberMapper crewMemberMapper,
        CrewManifestMapper crewManifestMapper,
        CargoManifestMapper cargoManifestMapper,
        PortAuthorityOfficerMapper portAuthorityOfficerMapper,
        ShippingAgentRepresentativeMapper shippingAgentRepresentativeMapper,
        VesselMapper vesselMapper,
        DockMapper dockMapper)
    {
        _vvnFactory = vvnFactory ?? throw new ArgumentNullException(nameof(vvnFactory));
        _crewMemberMapper = crewMemberMapper ?? throw new ArgumentNullException(nameof(crewMemberMapper));
        _crewManifestMapper = crewManifestMapper ?? throw new ArgumentNullException(nameof(crewManifestMapper));
        _cargoManifestMapper = cargoManifestMapper ?? throw new ArgumentNullException(nameof(cargoManifestMapper));
        _portAuthorityOfficerMapper = portAuthorityOfficerMapper ?? throw new ArgumentNullException(nameof(portAuthorityOfficerMapper));
        _shippingAgentRepresentativeMapper = shippingAgentRepresentativeMapper ?? throw new ArgumentNullException(nameof(shippingAgentRepresentativeMapper));
        _vesselMapper = vesselMapper ?? throw new ArgumentNullException(nameof(vesselMapper));
        _dockMapper = dockMapper ?? throw new ArgumentNullException(nameof(dockMapper));
    }
    
    public IEnumerable<VesselVisitNotification> ToDomain(IEnumerable<VesselVisitNotificationModel> vvnDataModels)
    {
        var vvnDomainList = new List<VesselVisitNotification>();
        foreach (var vvnDataModel in vvnDataModels)
        {
            try
            {
                var vvnDomain = ToDomain(vvnDataModel);
                if (vvnDomain != null)
                    vvnDomainList.Add(vvnDomain);
            }
            catch (Exception ex)
            {
                Console.WriteLine($"VesselVisitNotificationMapper.ToDomain: skipping invalid VVN data model: {ex.Message}");
            }
        }

        return vvnDomainList;
    }

    /// <summary>
    /// Converts a VesselVisitNotificationDTO to a VesselVisitNotification domain entity.
    /// </summary>
    /// <param name="dto">
    /// The DTO to convert.
    /// </param>
    /// <param name="vessel">
    /// The associated Vessel domain entity.
    /// </param>
    /// <param name="officer">
    /// The associated Port Authority Officer domain entity (may be null).
    /// </param>
    /// <param name="representative">
    /// The associated Shipping Agent Representative domain entity.
    /// </param>
    /// <param name="dock">
    /// The associated Dock domain entity (optional).
    /// </param>
    /// <returns>
    /// The converted VesselVisitNotification domain entity, or null if conversion fails.
    /// </returns>
    public VesselVisitNotification? ToDomain(VesselVisitNotificationDTO dto, Vessel vessel, PortAuthorityOfficer? officer, ShippingAgentRepresentative representative, Dock? dock)
    {
        if (dto == null) throw new ArgumentNullException(nameof(dto));

        try
        {
            // Crew members via mapper
            var crewMembers = (dto.CrewManifest.CrewMembers ?? Enumerable.Empty<CrewMemberDTO>())
                .Select(cm => _crewMemberMapper.ToDomain(cm)).ToList();

            // VVN id
            var vvnId = VesselVisitNotificationId.Parse(dto.VesselVisitNotificationId);

            // Dates
            var dateArrival = new Date(dto.DateArrival.Day, dto.DateArrival.Month, dto.DateArrival.Year);
            var dateDeparture = new Date(dto.DateDeparture.Day, dto.DateDeparture.Month, dto.DateDeparture.Year);

            // Cargo manifest via cargo manifest mapper
            var cargoManifest = _cargoManifestMapper.ToDomain(dto.CargoManifest, vvnId);

            // VVN status
            if (!Enum.TryParse<VVNStatus>(dto.VVNStatus, true, out var vvnStatus))
                vvnStatus = default;

            // Create domain VVN
            var portOfficerResolved = officer ?? null;
            var vvn = _vvnFactory.NewVesselVisitNotificationWithId(
                vvnId,
                crewMembers,
                dateArrival,
                dateDeparture,
                cargoManifest,
                portOfficerResolved,
                vessel,
                representative,
                new List<Decision>(),
                vvnStatus,
                null,
                null);

            // Optional: reason
            ReasonDtoToDomain(dto, vvn);

            // Optional: decisions
            DecisionsDtoToDomain(dto, vvn);

            // Status
            StatusDtoToDomain(dto, vvn);

            // Optional: assigned dock
            if (dock != null)
            {
                vvn.AssignDock(dock);
            }

            return vvn;
        }
        catch (Exception ex)
        {
            Console.WriteLine($"VesselVisitNotificationMapper.ToDomain: {ex.Message}");
            return null;
        }
    }

    /// <summary>
    /// Converts VVN status from DTO to domain.
    /// </summary>
    /// <param name="dto">
    /// The DTO containing the status.
    /// </param>
    /// <param name="vvn">
    /// The VesselVisitNotification domain entity to update.
    /// </param>
    private static void StatusDtoToDomain(VesselVisitNotificationDTO dto, VesselVisitNotification vvn)
    {
        if (!string.IsNullOrWhiteSpace(dto.VVNStatus) &&
            Enum.TryParse<VVNStatus>(dto.VVNStatus, true, out var status))
            vvn.UpdateStatus(status);
    }

    /// <summary>
    /// Converts Decisions from DTO to domain.
    /// </summary>
    /// <param name="dto">
    /// The DTO containing the decisions.
    /// </param>
    /// <param name="vvn">
    /// The VesselVisitNotification domain entity to update.
    /// </param>
    private static void DecisionsDtoToDomain(VesselVisitNotificationDTO dto, VesselVisitNotification vvn)
    {
        if (dto.Decisions.Any())
        {
            var decisions = new List<Decision>();
            var regex = new System.Text.RegularExpressions.Regex(@"OfficerId:\s*(?<off>[^,]+),\s*Timestamp:\s*(?<ts>[^,]+),\s*Status:\s*(?<st>[^,]+)(?:,\s*Reason:\s*(?<re>.*))?", System.Text.RegularExpressions.RegexOptions.Compiled);
            foreach (var d in dto.Decisions)
            {
                try
                {
                    if (string.IsNullOrWhiteSpace(d)) continue;
                    var m = regex.Match(d);
                    if (!m.Success)
                    {
                        Console.WriteLine($"VesselVisitNotificationMapper.DecisionsDtoToDomain: could not parse decision string '{d}', skipping.");
                        continue;
                    }

                    var offText = m.Groups["off"].Value.Trim();
                    var tsText = m.Groups["ts"].Value.Trim();
                    var stText = m.Groups["st"].Value.Trim();
                    var reText = m.Groups["re"].Success ? m.Groups["re"].Value.Trim() : null;

                    // OfficerId: try to create value object
                    var officerId = new PortAuthorityOfficerId(offText);

                    // Timestamp: parse ISO 8601 using DateTimeOffset.TryParse
                    if (!DateTimeOffset.TryParse(tsText, null, System.Globalization.DateTimeStyles.AssumeUniversal | System.Globalization.DateTimeStyles.AdjustToUniversal, out var timestamp))
                    {
                        Console.WriteLine($"VesselVisitNotificationMapper.DecisionsDtoToDomain: invalid timestamp '{tsText}', using UtcNow.");
                        timestamp = DateTimeOffset.UtcNow;
                    }

                    // Status: try parse to VVNStatus
                    if (!Enum.TryParse<VVNStatus>(stText, true, out var status))
                    {
                        Console.WriteLine($"VesselVisitNotificationMapper.DecisionsDtoToDomain: invalid status '{stText}', skipping.");
                        continue;
                    }

                    Reason? reason = null;
                    if (!string.IsNullOrWhiteSpace(reText))
                    {
                        try
                        {
                            reason = new Reason(reText);
                        }
                        catch (Exception ex)
                        {
                            Console.WriteLine($"VesselVisitNotificationMapper.DecisionsDtoToDomain: invalid reason '{reText}': {ex.Message}, ignoring reason.");
                        }
                    }

                    decisions.Add(new Decision(officerId, timestamp, status, reason));
                }
                catch (Exception ex)
                {
                    Console.WriteLine($"VesselVisitNotificationMapper.DecisionsDtoToDomain: skipping invalid decision entry: {ex.Message}");
                }
            }

            if (decisions.Any())
                vvn.UpdateDecisions(decisions);
        }
    }


    /// <summary>
    /// Converts Reason from DTO to domain.
    /// </summary>
    /// <param name="dto">
    /// The DTO containing the reason.
    /// </param>
    /// <param name="vvn">
    /// The VesselVisitNotification domain entity to update.
    /// </param>
    private static void ReasonDtoToDomain(VesselVisitNotificationDTO dto, VesselVisitNotification vvn)
    {
        if (!string.IsNullOrWhiteSpace(dto.Reason))
        {
            try
            {
                vvn.UpdateReason(new Reason(dto.Reason));
            }
            catch (Exception ex)
            {
                Console.WriteLine($"VesselVisitNotificationMapper.ToDomain: invalid reason: {ex.Message}");
            }
        }
    }

    /// <summary>
    /// Converts a VesselVisitNotification domain entity to a data model.
    /// </summary>
    /// <param name="domain">
    /// The domain entity to convert.
    /// </param>
    /// <returns>
    /// The converted VesselVisitNotification data model.
    /// </returns>
    /// <exception cref="ArgumentNullException">
    /// Thrown if the domain parameter is null.
    /// </exception>
    public VesselVisitNotificationModel ToDataModel(VesselVisitNotification domain)
    {
        if (domain == null) throw new ArgumentNullException(nameof(domain));

        // Vessel
        var vesselModel = _vesselMapper.ToDataModel(domain.GetVessel());

        // Dock (optional)
        DockDataModel? dockModel = domain.GetDock() != null ? _dockMapper.ToDataModel(domain.GetDock()!) : null;

        // Crew manifest model
        var crewManifestModel = _crewManifestMapper.ToDataModel(domain.GetCrewManifest());

        // Cargo manifest model
        var cargoManifestModel = _cargoManifestMapper.ToDataModel(domain.GetCargoManifests());

        // Port authority officer model
        var portOfficerModel = domain.GetPortAuthorityOfficer() != null ? _portAuthorityOfficerMapper.ToDataModel(domain.GetPortAuthorityOfficer()!) : null;

        // Shipping agent representative model
        var shippingAgentRepresentativeModel = _shippingAgentRepresentativeMapper.ToDataModel(domain.GetShippingAgentRepresentative());

        // Construct VesselVisitNotificationModel using overload that accepts nested models
        return new VesselVisitNotificationModel(domain, vesselModel, shippingAgentRepresentativeModel, crewManifestModel, cargoManifestModel, portOfficerModel, dockModel);
    }

    /// <summary>
    /// Converts a VesselVisitNotification domain entity to a DTO.
    /// </summary>
    /// <param name="domain">
    /// The domain entity to convert.
    /// </param>
    /// <returns>
    /// The converted VesselVisitNotificationDTO.
    /// </returns>
    /// <exception cref="ArgumentNullException">
    /// Thrown if the domain parameter is null.
    /// </exception>
    public VesselVisitNotificationDTO ToDto(VesselVisitNotification domain)
    {
        if (domain == null) throw new ArgumentNullException(nameof(domain));

        // Crew manifest via mapper
        var crewDto = _crewManifestMapper.ToDto(domain.GetCrewManifest());

        // Dates
        var arrival = new DateDTO(domain.GetDateArrival().Day, domain.GetDateArrival().Month,
            domain.GetDateArrival().Year);
        var departure = new DateDTO(domain.GetDateDeparture().Day, domain.GetDateDeparture().Month,
            domain.GetDateDeparture().Year);

        // Decisions
        var decisionsDto = domain.GetDecisions().Select(d => d.ToString()).ToList();

        // Cargo manifest via mapper
        var cargoDto = _cargoManifestMapper.ToDTO(domain.GetCargoManifests());

        // Port authority officer via mapper - cache locally and use null-safe conversion
        var pao = domain.GetPortAuthorityOfficer();
        var portOfficer = pao?.GetPortAuthorityOfficerId()?.ToString() ?? null;

        // Shipping agent representative id - cache locally and use null-safe conversion
        var shippingRep = domain.GetShippingAgentRepresentative();
        var shippingRepId = shippingRep?.GetShippingAgentRepresentativeId()?.ToString() ?? string.Empty;

        
        // Construct and return DTO
        return new VesselVisitNotificationDTO(
            domain.GetVesselVisitNotificationId().Value,
            domain.GetVVNStatus().ToString(),
            crewDto,
            arrival,
            departure,
            domain.GetReason()?.ToString(),
            decisionsDto,
            cargoDto,
            portOfficer,
            domain.GetVessel().GetVesselImo().Value,
            shippingRepId,
            domain.GetDock()?.GetDockId().ToString()
        );
    }

    /// <summary>
    /// Updates an existing VesselVisitNotification domain entity with data from a DTO.
    /// </summary>
    /// <param name="vvn">
    /// The existing VesselVisitNotification domain entity to update.
    /// </param>
    /// <param name="dto">
    /// The DTO containing the updated data.
    /// </param>
    /// <param name="dock">
    /// Optional Dock to assign during the update.
    /// </param>
    /// <returns>
    /// The updated VesselVisitNotification domain entity.
    /// </returns>
    /// <exception cref="ArgumentNullException">
    /// Thrown if either the vvn or dto parameters are null.
    /// </exception>
    public VesselVisitNotification UpdateToDomain(VesselVisitNotification vvn, VesselVisitNotificationDTO dto, Dock? dock)
    {
        if (vvn == null) throw new ArgumentNullException(nameof(vvn));
        if (dto == null) throw new ArgumentNullException(nameof(dto));

        // Dates
        DatesDtoUpdateToDomain(vvn, dto);

        // Reason
        ReasonDtoUpdateToDomain(vvn, dto);
        
        // Dock
        if (dock != null)
        {
            vvn.AssignDock(dock);
        }

        // Decisions
        DecisionsDtoUpdateToDomain(vvn, dto);

        // Crew manifest: delegate to crew manifest mapper to replace members
        _crewManifestMapper.UpdateToDomain(vvn.GetCrewManifest(), dto.CrewManifest, vvn.GetVesselVisitNotificationId());

        // Cargo manifest: delegate to cargo manifest mapper (replaces containers/manifests)
        _cargoManifestMapper.UpdateToDomain(vvn.GetCargoManifests(), dto.CargoManifest, vvn.GetVesselVisitNotificationId());

        // Status
        StatusDtoUpdateToDomain(vvn, dto);

        return vvn;
    }

    /// <summary>
    /// Updates VVN status from DTO to domain.
    /// </summary>
    /// <param name="vvn">
    /// The VesselVisitNotification domain entity to update.
    /// </param>
    /// <param name="dto">
    /// The DTO containing the status.
    /// </param>
    private static void StatusDtoUpdateToDomain(VesselVisitNotification vvn, VesselVisitNotificationDTO dto)
    {
        if (!string.IsNullOrWhiteSpace(dto.VVNStatus) && Enum.TryParse<VVNStatus>(dto.VVNStatus, true, out var st))
            vvn.UpdateStatus(st);
    }

    /// <summary>
    /// Updates Decisions from DTO to domain.
    /// </summary>
    /// <param name="vvn">
    /// The VesselVisitNotification domain entity to update.
    /// </param>
    /// <param name="dto">
    /// The DTO containing the decisions.
    /// </param>
    private static void DecisionsDtoUpdateToDomain(VesselVisitNotification vvn, VesselVisitNotificationDTO dto)
    {
        if (dto.Decisions.Any())
        {
            var decisions = new List<Decision>();
            var regex = new System.Text.RegularExpressions.Regex(
                @"OfficerId:\s*(?<off>[^,]+),\s*Timestamp:\s*(?<ts>[^,]+),\s*Status:\s*(?<st>[^,]+)(?:,\s*Reason:\s*(?<re>.*))?",
                System.Text.RegularExpressions.RegexOptions.Compiled);
            foreach (var d in dto.Decisions)
            {
                try
                {
                    if (string.IsNullOrWhiteSpace(d)) continue;
                    var m = regex.Match(d);
                    if (!m.Success)
                    {
                        Console.WriteLine(
                            $"VesselVisitNotificationMapper.UpdateToDomain: could not parse decision string '{d}', skipping.");
                        continue;
                    }

                    var offText = m.Groups["off"].Value.Trim();
                    var tsText = m.Groups["ts"].Value.Trim();
                    var stText = m.Groups["st"].Value.Trim();
                    var reText = m.Groups["re"].Success ? m.Groups["re"].Value.Trim() : null;

                    // OfficerId: try to create value object
                    var officerId = new PortAuthorityOfficerId(offText);

                    // Timestamp: parse ISO 8601 using DateTimeOffset.TryParse
                    if (!DateTimeOffset.TryParse(tsText, null,
                            System.Globalization.DateTimeStyles.AssumeUniversal |
                            System.Globalization.DateTimeStyles.AdjustToUniversal, out var timestamp))
                    {
                        Console.WriteLine(
                            $"VesselVisitNotificationMapper.UpdateToDomain: invalid timestamp '{tsText}', using UtcNow.");
                        timestamp = DateTimeOffset.UtcNow;
                    }

                    // Status: try parse to VVNStatus
                    if (!Enum.TryParse<VVNStatus>(stText, true, out var status))
                    {
                        Console.WriteLine(
                            $"VesselVisitNotificationMapper.UpdateToDomain: invalid status '{stText}', skipping.");
                        continue;
                    }

                    Reason? reason = null;
                    if (!string.IsNullOrWhiteSpace(reText))
                    {
                        try
                        {
                            reason = new Reason(reText);
                        }
                        catch (Exception ex)
                        {
                            Console.WriteLine(
                                $"VesselVisitNotificationMapper.UpdateToDomain: invalid reason '{reText}': {ex.Message}, ignoring reason.");
                        }
                    }

                    decisions.Add(new Decision(officerId, timestamp, status, reason));
                }
                catch (Exception ex)
                {
                    Console.WriteLine(
                        $"VesselVisitNotificationMapper.UpdateToDomain: skipping invalid decision entry: {ex.Message}");
                }
            }
            if (decisions.Any())
                vvn.UpdateDecisions(decisions);
        }
    }

    /// <summary>
    /// Updates Reason from DTO to domain.
    /// </summary>
    /// <param name="vvn">
    /// The VesselVisitNotification domain entity to update.
    /// </param>
    /// <param name="dto">
    /// The DTO containing the reason.
    /// </param>
    private static void ReasonDtoUpdateToDomain(VesselVisitNotification vvn, VesselVisitNotificationDTO dto)
    {
        if (!string.IsNullOrWhiteSpace(dto.Reason))
        {
            try
            {
                vvn.UpdateReason(new Reason(dto.Reason));
            }
            catch (Exception ex)
            {
                Console.WriteLine($"VesselVisitNotificationMapper.UpdateToDomain: invalid reason: {ex.Message}");
            }
        }
    }

    /// <summary>
    /// Updates Dates from DTO to domain.
    /// </summary>
    /// <param name="vvn">
    /// The VesselVisitNotification domain entity to update.
    /// </param>
    /// <param name="dto">
    /// The DTO containing the dates.
    /// </param>
    private static void DatesDtoUpdateToDomain(VesselVisitNotification vvn, VesselVisitNotificationDTO dto)
    {
        try
        {
            vvn.UpdateDateOfArrival(new Date(dto.DateArrival.Day, dto.DateArrival.Month, dto.DateArrival.Year));
        }
        catch (Exception ex)
        {
            Console.WriteLine($"VesselVisitNotificationMapper.UpdateToDomain: invalid arrival date: {ex.Message}");
        }

        try
        {
            vvn.UpdateDateOfDeparture(new Date(dto.DateDeparture.Day, dto.DateDeparture.Month, dto.DateDeparture.Year));
        }
        catch (Exception ex)
        {
            Console.WriteLine($"VesselVisitNotificationMapper.UpdateToDomain: invalid departure date: {ex.Message}");
        }
    }

    /// <summary>
    /// Converts a collection of VesselVisitNotification domain entities to a collection of DTOs.
    /// </summary>
    /// <param name="vvns">
    /// The collection of domain entities to convert.
    /// </param>
    /// <returns>
    /// The converted collection of VesselVisitNotificationDTOs.
    /// </returns>
    /// <exception cref="ArgumentNullException">
    /// Thrown if the vvns parameter is null.
    /// </exception>
    public IEnumerable<VesselVisitNotificationDTO> ToDto(IEnumerable<VesselVisitNotification> vvns)
    {
        if (vvns == null) throw new ArgumentNullException(nameof(vvns));
        var list = new List<VesselVisitNotificationDTO>();
        foreach (var v in vvns)
        {
            list.Add(ToDto(v));
        }
        return list;
    }

    /// <summary>
    /// Converts a VesselVisitNotificationModel to a VesselVisitNotification domain entity.
    /// </summary>
    /// <param name="model">
    /// The model to convert.
    /// </param>
    /// <returns>
    /// The converted VesselVisitNotification domain entity, or null if conversion fails.
    /// </returns>
    /// <exception cref="ArgumentNullException">
    /// Thrown if any of the parameters are null.
    /// </exception>
    public VesselVisitNotification? ToDomain(VesselVisitNotificationModel model)
    {
        if (model == null) throw new ArgumentNullException(nameof(model));

        try
        {
            // parse id
            var vvnId = VesselVisitNotificationId.Parse(model.VesselVisitNotificationId);

            // crew manifest via mapper
            var crewManifest = _crewManifestMapper.ToDomain(model.CrewManifest, vvnId);
            var crewMembers = crewManifest.GetAllCrewMembers();

            // dates
            var arrivalDate = new Date(model.DateArrival.Day, model.DateArrival.Month, model.DateArrival.Year);
            var departureDate = new Date(model.DateDeparture.Day, model.DateDeparture.Month, model.DateDeparture.Year);

            // cargo manifest via mapper
            var cargoManifest = _cargoManifestMapper.ToDomain(model.CargoManifest, vvnId);

            // port authority officer via mapper
            PortAuthorityOfficer? portOfficer = null;
            if (model.PortAuthorityOfficer != null)
            {
                portOfficer = _portAuthorityOfficerMapper.ToDomain(model.PortAuthorityOfficer);
            }

            // vessel
            var vessel = _vesselMapper.ToDomain(model.Vessel);

            // shipping agent representative
            var shippingAgentRepresentative = _shippingAgentRepresentativeMapper.ToDomain(model.ShippingAgentRepresentative);

            // decisions: parse stored strings
            var decisions = new List<Decision>();
            var regex = new System.Text.RegularExpressions.Regex(@"OfficerId:\s*(?<off>[^,]+),\s*Timestamp:\s*(?<ts>[^,]+),\s*Status:\s*(?<st>[^,]+)(?:,\s*Reason:\s*(?<re>.*))?", System.Text.RegularExpressions.RegexOptions.Compiled);
            foreach (var d in model.Decisions)
            {
                try
                {
                    if (string.IsNullOrWhiteSpace(d)) continue;
                    var m = regex.Match(d);
                    if (!m.Success) continue;
                    var offText = m.Groups["off"].Value.Trim();
                    var tsText = m.Groups["ts"].Value.Trim();
                    var stText = m.Groups["st"].Value.Trim();
                    var reText = m.Groups["re"].Success ? m.Groups["re"].Value.Trim() : null;

                    var officerId = new PortAuthorityOfficerId(offText);
                    if (!DateTimeOffset.TryParse(tsText, null, System.Globalization.DateTimeStyles.AssumeUniversal | System.Globalization.DateTimeStyles.AdjustToUniversal, out var timestamp))
                        timestamp = DateTimeOffset.UtcNow;
                    if (!Enum.TryParse<VVNStatus>(stText, true, out var status)) continue;
                    Reason? reason = null;
                    if (!string.IsNullOrWhiteSpace(reText)) reason = new Reason(reText);
                    decisions.Add(new Decision(officerId, timestamp, status, reason));
                }
                catch { /* ignore malformed entries */ }
            }

            // vvn status
            if (!Enum.TryParse<VVNStatus>(model.VVNStatus, true, out var vvnStatus))
                vvnStatus = default;

            // create domain entity
            if (vessel != null)
            {
                var vvn = _vvnFactory.NewVesselVisitNotificationWithId(
                    vvnId,
                    crewMembers,
                    arrivalDate,
                    departureDate,
                    cargoManifest,
                    portOfficer,
                    vessel,
                    shippingAgentRepresentative,
                    decisions,
                    vvnStatus,
                    model.Reason != null ? new Reason(model.Reason) : null,
                    model.AssignedDock != null ? _dockMapper.ToDomain(model.AssignedDock) : null
                );

                return vvn;
            }

            throw new Exception("Failed to map Vessel from model");
        }
        catch (Exception ex)
        {
            Console.WriteLine($"VesselVisitNotificationMapper.ToDomain(Model): {ex.Message}");
        }

        return null;
    }

    /// <summary>
    /// Update an existing VesselVisitNotificationModel from a domain VesselVisitNotification.
    /// </summary>
    public bool UpdateDataModel(VesselVisitNotificationModel model, VesselVisitNotification domain)
    {
        if (model == null) throw new ArgumentNullException(nameof(model));
        if (domain == null) throw new ArgumentNullException(nameof(domain));

        // Simple scalar fields
        model.VVNStatus = domain.GetVVNStatus().ToString();
        model.Reason = domain.GetReason()?.ToString();
        model.Decisions = domain.GetDecisions().Select(d => d.ToString()).ToList();

        // Dates
        model.DateArrival = new DateModel(domain.GetDateArrival());
        model.DateDeparture = new DateModel(domain.GetDateDeparture());

        // Vessel
        model.Vessel = _vesselMapper.ToDataModel(domain.GetVessel());

        // Crew manifest
        model.CrewManifest = _crewManifestMapper.ToDataModel(domain.GetCrewManifest());

        // Cargo manifest
        model.CargoManifest = _cargoManifestMapper.ToDataModel(domain.GetCargoManifests());

        // Port authority officer
        model.PortAuthorityOfficer = domain.GetPortAuthorityOfficer() != null ? _portAuthorityOfficerMapper.ToDataModel(domain.GetPortAuthorityOfficer()!) : null;

        // Shipping agent representative
        model.ShippingAgentRepresentative = _shippingAgentRepresentativeMapper.ToDataModel(domain.GetShippingAgentRepresentative());

        // Assigned dock (optional)
        model.AssignedDock = domain.GetDock() != null ? _dockMapper.ToDataModel(domain.GetDock()!) : null;

        return true;
    }

}
