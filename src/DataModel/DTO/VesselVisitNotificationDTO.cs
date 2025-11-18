namespace DataModel.DTO;

/// <summary>
/// DTO that captures a full Vessel Visit Notification (VVN) including related entities.
/// This file contains small nested DTOs for related domain objects to keep the VVN DTO
/// self-contained and easy to use from the Web/API layer.
/// </summary>
public class VesselVisitNotificationDTO
{
    /// <summary>
    /// Business identifier for the Vessel Visit Notification.
    /// This is automatically generated when creating a new VVN.
    /// </summary>
    public string VesselVisitNotificationId { get; set; } = string.Empty;

    /// <summary>
    /// Status of the Vessel Visit Notification.
    /// </summary>
    public string VVNStatus { get; set; } = string.Empty;
    
    /// <summary>
    /// Crew manifest associated with the Vessel Visit Notification.
    /// </summary>
    public CrewManifestDTO CrewManifest { get; set; } = new CrewManifestDTO();

    /// <summary>
    /// Date of the arrival of the vessel.
    /// </summary>
    public DateDTO DateArrival { get; set; } = new DateDTO();
    
    /// <summary>
    /// Date of the departure of the vessel.
    /// </summary>
    public DateDTO DateDeparture { get; set; } = new DateDTO();

    /// <summary>
    /// Reason for approval or rejection of the Vessel Visit Notification.
    /// </summary>
    public string? Reason { get; set; }

    /// <summary>
    /// Details of the events related to the Vessel Visit Notification.
    /// </summary>
    public List<string> Decisions { get; set; } = new List<string>();

    /// <summary>
    /// List of cargo manifests associated with the Vessel Visit Notification. Minimum 0 and maximum 2.
    /// </summary>
    public CargoManifestDTO CargoManifest { get; set; } = new CargoManifestDTO();

    /// <summary>
    /// Port Authority Officer associated with the Vessel Visit Notification.
    /// </summary>
    public string? PortAuthorityOfficerId { get; set; }

    /// <summary>
    /// Port Authority Officer Name associated with the Vessel Visit Notification.
    /// </summary>
    public string? PortAuthorityOfficerName { get; set; }

    /// <summary>
    /// Vessel associated with the Vessel Visit Notification.
    /// </summary>
    public string VesselIMO { get; set; } = string.Empty;

    /// <summary>
    /// Shipping Agent Representative associated with the Vessel Visit Notification.
    /// </summary>
    public string ShippingAgentRepresentativeId { get; set; } = string.Empty;
    
    /// <summary>
    /// Assigned dock for the vessel visit notification, if approved.
    /// </summary>
    public string? AssignedDock { get; set; }
    
    /// <summary>
    /// Parameterless constructor for serialization/deserialization
    /// </summary>
    public VesselVisitNotificationDTO()
    {
        
    }

    /// <summary>
    /// Constructor to initialize properties
    /// </summary>
    /// <param name="vvnId">
    /// Business identifier for the Vessel Visit Notification.
    /// This is automatically generated when creating a new VVN.
    /// </param>
    /// <param name="vvnStatus">
    /// Status of the Vessel Visit Notification.
    /// </param>
    /// <param name="crewManifest">
    /// Crew manifest associated with the Vessel Visit Notification.
    /// </param>
    /// <param name="dateArrival">
    /// Date of the arrival of the vessel.
    /// </param>
    /// <param name="dateDeparture">
    /// Date of the departure of the vessel.
    /// </param>
    /// <param name="reason">
    /// Reason for approval or rejection of the Vessel Visit Notification.
    /// </param>
    /// <param name="decisions">
    /// Details of the events related to the Vessel Visit Notification.
    /// </param>
    /// <param name="cargoManifest">
    /// List of cargo manifests associated with the Vessel Visit Notification. Minimum 0 and maximum 2.
    /// </param>
    /// <param name="portAuthorityOfficerId">
    /// Port Authority Officer associated with the Vessel Visit Notification.
    /// </param>
    /// <param name="vesselIMO">
    /// Vessel associated with the Vessel Visit Notification.
    /// </param>
    /// <param name="shippingAgentRepresentativeId">
    /// Shipping Agent Representative associated with the Vessel Visit Notification.
    /// </param>
    /// <param name="assignedDock">
    /// Assigned dock for the vessel visit notification, if approved.
    /// </param>
    public VesselVisitNotificationDTO(string vvnId, string vvnStatus, CrewManifestDTO crewManifest, DateDTO dateArrival,
        DateDTO dateDeparture, string? reason, List<string> decisions, CargoManifestDTO cargoManifest,
        string? portAuthorityOfficerId, string vesselIMO, string shippingAgentRepresentativeId, string? assignedDock)
    {
        VesselVisitNotificationId = vvnId;
        VVNStatus = vvnStatus;
        CrewManifest = crewManifest;
        DateArrival = dateArrival;
        DateDeparture = dateDeparture;
        Reason = reason;
        Decisions = decisions;
        CargoManifest = cargoManifest;

        if (portAuthorityOfficerId != null)
        {
            PortAuthorityOfficerId = portAuthorityOfficerId;
        }

        VesselIMO = vesselIMO;
        ShippingAgentRepresentativeId = shippingAgentRepresentativeId;

        if (assignedDock != null)
        {
            AssignedDock = assignedDock;
        }
    }

    /// <summary>
    /// Convenience constructor used when creating a VVN on the client side where the ID is not known.
    /// The server will generate the identifier when registering if this value is empty.
    /// </summary>
    public VesselVisitNotificationDTO(string vvnStatus, CrewManifestDTO crewManifest, DateDTO dateArrival,
        DateDTO dateDeparture, string? reason, List<string> decisions, CargoManifestDTO cargoManifest,
        string? portAuthorityOfficerId, string vesselIMO, string shippingAgentRepresentativeId, string? assignedDock)
    {
        VesselVisitNotificationId = string.Empty; // server will generate
        VVNStatus = vvnStatus;
        CrewManifest = crewManifest;
        DateArrival = dateArrival;
        DateDeparture = dateDeparture;
        Reason = reason;
        Decisions = decisions;
        CargoManifest = cargoManifest;

        if (portAuthorityOfficerId != null)
        {
            PortAuthorityOfficerId = portAuthorityOfficerId;
        }
        
        VesselIMO = vesselIMO;
        ShippingAgentRepresentativeId = shippingAgentRepresentativeId;
        
        if (assignedDock != null)
        {
            AssignedDock = assignedDock;
        }
    }
}
