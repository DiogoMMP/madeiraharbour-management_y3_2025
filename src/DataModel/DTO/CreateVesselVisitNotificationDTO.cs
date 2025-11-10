namespace DataModel.DTO;

/// <summary>
/// DTO used by clients to create a new Vessel Visit Notification. It intentionally does not
/// include fields that are set later (reason, decisions, port authority assignment, assigned dock) —
/// those belong to the full DTO and domain operations.
/// </summary>
public class CreateVesselVisitNotificationDTO
{
    public CrewManifestDTO CrewManifest { get; set; } = new CrewManifestDTO();
    public DateDTO DateArrival { get; set; } = new DateDTO();
    public DateDTO DateDeparture { get; set; } = new DateDTO();
    public CargoManifestDTO CargoManifest { get; set; } = new CargoManifestDTO();

    // Creation-only required identifiers
    public string VesselIMO { get; set; } = string.Empty;
    public string ShippingAgentRepresentativeId { get; set; } = string.Empty;
    // Initial status requested by the client (e.g. "InProgress" or "Submitted"). If not provided, server will default to Submitted.
    public string VvnStatus { get; set; } = string.Empty;

    /// <summary>
    /// Parameterless constructor for model binding/serialization.
    /// </summary>
    public CreateVesselVisitNotificationDTO() { }

    /// <summary>
    /// Convenience constructor for tests/clients to create the DTO in code.
    /// Only essential identification fields are required.
    /// </summary>
    public CreateVesselVisitNotificationDTO(
        string vesselImo,
        string shippingAgentRepresentativeId,
        CrewManifestDTO crewManifest,
        DateDTO dateArrival,
        DateDTO dateDeparture,
        CargoManifestDTO cargoManifest,
        string vvnStatus)
    {
        VesselIMO = vesselImo;
        ShippingAgentRepresentativeId = shippingAgentRepresentativeId;
        CrewManifest = crewManifest;
        DateArrival = dateArrival;
        DateDeparture = dateDeparture;
        CargoManifest = cargoManifest;
        VvnStatus = vvnStatus;
    }
}
