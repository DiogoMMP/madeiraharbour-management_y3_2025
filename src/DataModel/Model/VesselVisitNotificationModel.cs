namespace DataModel.Model;

using Domain.Model.VesselVisitNotification.Entities;

/// <summary>
/// Persistence model representing a Vessel Visit Notification (VVN).
/// This model is intentionally aligned with the DTO and domain entity shape
/// but uses dedicated data model classes for nested objects so EF Core
/// mapping and future evolution are easier to manage.
/// </summary>
public class VesselVisitNotificationModel
{
    /// <summary>
    /// EF Core primary key (database id)
    /// </summary>
    public long Id { get; set; }

    /// <summary>
    /// Business identifier for the VVN (stored as string).
    /// </summary>
    public string VesselVisitNotificationId { get; set; } = string.Empty;

    /// <summary>
    /// Status of the VVN (stored as string for simplicity).
    /// </summary>
    public string VVNStatus { get; set; } = string.Empty;

    /// <summary>
    /// Crew manifest associated with the VVN.
    /// </summary>
    public CrewManifestModel CrewManifest { get; set; } = null!;

    /// <summary>
    /// Arrival date of the vessel.
    /// </summary>
    public DateModel DateArrival { get; set; } = null!;

    /// <summary>
    /// Departure date of the vessel.
    /// </summary>
    public DateModel DateDeparture { get; set; } = null!;

    /// <summary>
    /// Optional reason for approval/rejection.
    /// </summary>
    public string? Reason { get; set; }

    /// <summary>
    /// Timestamp information for the VVN.
    /// </summary>
    public TimestampModel Timestamp { get; set; } = null!;

    /// <summary>
    /// Cargo manifest associated with the VVN.
    /// </summary>
    public CargoManifestModel CargoManifest { get; set; } = null!;

    /// <summary>
    /// Port authority officer information.
    /// </summary>
    public PortAuthorityOfficerModel PortAuthorityOfficer { get; set; } = null!;

    /// <summary>
    /// Vessel IMO number for the vessel making the visit.
    /// </summary>
    public string VesselIMO { get; set; } = string.Empty;

    /// <summary>
    /// Shipping agent representative id associated with the VVN.
    /// </summary>
    public string ShippingAgentRepresentative { get; set; } = null!;

    /// <summary>
    /// Parameterless constructor required by EF Core/ORM tools.
    /// </summary>
    protected VesselVisitNotificationModel() { }

    /// <summary>
    /// Constructs a VesselVisitNotificationModel from a VesselVisitNotification domain entity.
    /// </summary>
    /// <param name="domain">
    /// The domain entity to convert into the persistence model.
    /// </param>
    public VesselVisitNotificationModel(VesselVisitNotification domain)
    {
        VesselVisitNotificationId = domain.GetVesselVisitNotificationId().Value;
        VVNStatus = domain.GetVVNStatus().ToString();
        CrewManifest = new CrewManifestModel(domain.GetCrewManifest());
        DateArrival = new DateModel(domain.GetDateArrival());
        DateDeparture = new DateModel(domain.GetDateDeparture());
        Reason = domain.GetReason()?.ToString();
        Timestamp = new TimestampModel(domain.GetTimestamp());
        CargoManifest = new CargoManifestModel(domain.GetCargoManifests());
        PortAuthorityOfficer = new PortAuthorityOfficerModel(domain.GetPortAuthorityOfficer());
        VesselIMO = domain.GetVessel().GetVesselImo().Value;
        ShippingAgentRepresentative = domain.GetShippingAgentRepresentative().GetShippingAgentRepresentativeId().ToString() ?? string.Empty;
    }
}