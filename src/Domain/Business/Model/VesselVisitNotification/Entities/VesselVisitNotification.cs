namespace Domain.Model.VesselVisitNotification.Entities;

using System.ComponentModel.DataAnnotations;
using ValueObjects;
using CargoManifest.Entities;
using PortAuthorityOfficer.Entities;
using Vessel.Entities;
using ShippingAgentRepresentative.Entities;
using Dock.Entities;


/// <summary>
/// Represents a Vessel Visit Notification (VVN) entity.
/// </summary>
public class VesselVisitNotification
{
    /// <summary>
    /// Persistence ID for the VesselVisitNotification entity.
    /// </summary>
    private long Id { get; set; }
    
    /// <summary>
    /// ID for the VesselVisitNotification entity.
    /// </summary>
    [Key]
    public VesselVisitNotificationId VesselVisitNotificationId { get; private set; }
    
    /// <summary>
    /// Status of the Vessel Visit Notification.
    /// </summary>
    public VVNStatus VVNStatus { get; private set; }
    
    /// <summary>
    /// Crew manifest associated with the Vessel Visit Notification.
    /// </summary>
    public CrewManifest CrewManifest { get; private set; }
    
    /// <summary>
    /// Date of the arrival of the vessel.
    /// </summary>
    public Date DateArrival { get; private set; }
    
    /// <summary>
    /// Date of the departure of the vessel.
    /// </summary>
    public Date DateDeparture { get; private set; }
    
    /// <summary>
    /// Reason for approval or rejection of the Vessel Visit Notification.
    /// </summary>
    public Reason? Reason { get; private set; }
    
    /// <summary>
    /// List of timestamps for the Vessel Visit Notification.
    /// </summary>
    public List<Decision> Decisions { get; private set; }
    
    /// <summary>
    /// List of cargo manifests associated with the Vessel Visit Notification. Minimum 0 and maximum 2.
    /// </summary>
    public CargoManifest CargoManifest { get; private set; }
    
    /// <summary>
    /// Port Authority Officer associated with the Vessel Visit Notification.
    /// May be null initially and only assigned when the VVN is approved or rejected.
    /// </summary>
    public PortAuthorityOfficer? PortAuthorityOfficer { get; private set; }
    
    /// <summary>
    /// The vessel making the visit associated with the Vessel Visit Notification.
    /// </summary>
    public Vessel Vessel { get; private set; }
    
    /// <summary>
    /// Shipping Agent associated with the Vessel Visit Notification.
    /// </summary>
    public ShippingAgentRepresentative ShippingAgentRepresentative { get; private set; }
    
    /// <summary>
    /// Dock associated with the Vessel Visit Notification.
    /// </summary>
    public Dock? Dock { get; private set; }
    
    /// <summary>
    /// Private constructor for ORM use only.
    /// </summary>
    private VesselVisitNotification()
    {
        // For ORM use only - initialize non-nullable properties to satisfy the compiler/nullable analysis
        VesselVisitNotificationId = null!;
        VVNStatus = default;
        CrewManifest = null!;
        DateArrival = default!;
        DateDeparture = default!;
        Decisions = new List<Decision>();
        CargoManifest = null!;
        PortAuthorityOfficer = null;
        Vessel = null!;
        ShippingAgentRepresentative = null!;
    }
    
    /// <summary>
    /// Constructor for VesselVisitNotification entity.
    /// </summary>
    /// <param name="crewManifest">
    /// The manifest of the crew on board the vessel.
    /// </param>
    /// <param name="dateOfArrival">
    /// The date of arrival of the vessel.
    /// </param>
    /// <param name="dateOfDeparture">
    /// The date of departure of the vessel.
    /// </param>
    /// <param name="cargoManifests">
    /// The list of cargo manifests associated with the vessel visit.
    /// </param>
    /// <param name="portAuthorityOfficer">
    /// The port authority officer overseeing the vessel visit (optional at creation).
    /// </param>
    /// <param name="vessel">
    /// The vessel making the visit.
    /// </param>
    /// <param name="shippingAgentRepresentative">
    /// The shipping agent representing the vessel.
    /// </param>
    /// <param name="existingVVNCount">
    /// The current number of existing Vessel Visit Notifications for the port and year.
    /// </param>
    public VesselVisitNotification (
        CrewManifest crewManifest,
        Date dateOfArrival,
        Date dateOfDeparture,
        CargoManifest cargoManifests,
        PortAuthorityOfficer? portAuthorityOfficer,
        Vessel vessel,
        ShippingAgentRepresentative shippingAgentRepresentative,
        int existingVVNCount
        )
    {
        VesselVisitNotificationId = new VesselVisitNotificationId(existingVVNCount);
        CrewManifest = crewManifest;
        DateArrival = dateOfArrival;
        DateDeparture = dateOfDeparture;
        VerifyIfDatesAreValid(DateArrival, DateDeparture);
        Decisions = new List<Decision>();
        VVNStatus = VVNStatus.InProgress;
        CargoManifest = cargoManifests;
        PortAuthorityOfficer = portAuthorityOfficer; // may be null initially
        Vessel = vessel;
        ShippingAgentRepresentative = shippingAgentRepresentative;
    }
    
    /// <summary>
    /// Constructor for VesselVisitNotification entity with existing ID.
    /// </summary>
    /// <param name="existingVesselVisitNotificationId">
    /// The existing Vessel Visit Notification ID.
    /// </param>
    /// <param name="crewMembers">
    /// The list of crew members on board the vessel.
    /// </param>
    /// <param name="dateOfArrival">
    /// The date of arrival of the vessel.
    /// </param>
    /// <param name="dateOfDeparture">
    /// The date of departure of the vessel.
    /// </param>
    /// <param name="cargoManifests">
    /// The list of cargo manifests associated with the vessel visit.
    /// </param>
    /// <param name="portAuthorityOfficer">
    /// The port authority officer overseeing the vessel visit (optional at creation).
    /// </param>
    /// <param name="vessel">
    /// The vessel making the visit.
    /// </param>
    /// <param name="shippingAgentRepresentative">
    /// The shipping agent representing the vessel.
    /// </param>
    /// <param name="decisions">
    /// The list of decisions made regarding the vessel visit.
    /// </param>
    /// <param name="vvnStatus">
    /// The status of the Vessel Visit Notification.
    /// </param>
    /// <param name="reason">
    /// The reason for approval or rejection of the Vessel Visit Notification.
    /// </param>
    /// <param name="dock">
    /// The dock assigned to the vessel visit.
    /// </param>
    public VesselVisitNotification (
        VesselVisitNotificationId existingVesselVisitNotificationId,
        List<CrewMember> crewMembers,
        Date dateOfArrival,
        Date dateOfDeparture,
        CargoManifest cargoManifests,
        PortAuthorityOfficer? portAuthorityOfficer,
        Vessel vessel,
        ShippingAgentRepresentative shippingAgentRepresentative,
        List<Decision> decisions,
        VVNStatus vvnStatus,
        Reason? reason,
        Dock? dock)
    {
        VesselVisitNotificationId = existingVesselVisitNotificationId;
        CrewManifest = new CrewManifest(crewMembers, existingVesselVisitNotificationId);
        DateArrival = dateOfArrival;
        DateDeparture = dateOfDeparture;
        VerifyIfDatesAreValid(DateArrival, DateDeparture);
        Decisions = decisions;
        VVNStatus = vvnStatus;
        if (VVNStatus == VVNStatus.Rejected)
        {
            Reason = reason ?? throw new ArgumentException("Reason must be provided when VVN is rejected.");
        }
        CargoManifest = cargoManifests;
        PortAuthorityOfficer = portAuthorityOfficer; // may be null initially
        Vessel = vessel;
        ShippingAgentRepresentative = shippingAgentRepresentative;
        if (dock != null)
        {
            Dock = dock;
        }
    }
    
    public void VerifyIfDatesAreValid(Date dateOfArrival, Date dateOfDeparture)
    {
        if (dateOfDeparture.IsBefore(dateOfArrival))
        {
            throw new ArgumentException("Departure date cannot be before arrival date.");
        }
    }
    
    /// <summary>
    /// Get the VesselVisitNotificationId.
    /// </summary>
    /// <returns>
    /// The VesselVisitNotificationId.
    /// </returns>
    public VesselVisitNotificationId GetVesselVisitNotificationId() => VesselVisitNotificationId;
    
    /// <summary>
    /// Get the VVNStatus.
    /// </summary>
    /// <returns>
    /// The VVNStatus.
    /// </returns>
    public VVNStatus GetVVNStatus() => VVNStatus;
    
    /// <summary>
    /// Get the CrewManifest.
    /// </summary>
    /// <returns>
    /// The CrewManifest.
    /// </returns>
    public CrewManifest GetCrewManifest() => CrewManifest;
  
    /// <summary>
    /// Get the DateArrival.
    /// </summary>
    /// <returns>
    /// The DateArrival.
    /// </returns>
    public Date GetDateArrival() => DateArrival;
    
    /// <summary>
    /// Get the DateDeparture.
    /// </summary>
    /// <returns>
    /// The DateDeparture.
    /// </returns>
    public Date GetDateDeparture() => DateDeparture;
    
    /// <summary>
    /// Get the Reason.
    /// </summary>
    /// <returns>
    /// The Reason.
    /// </returns>
    public Reason? GetReason() => Reason;
    
    /// <summary>
    /// Get the list of Decisions.
    /// </summary>
    /// <returns>
    /// The list of Decisions.
    /// </returns>
    public List<Decision> GetDecisions() => Decisions;
    
    /// <summary>
    /// Get the list of CargoManifests.
    /// </summary>
    /// <returns>
    /// The list of CargoManifests.
    /// </returns>
    public CargoManifest GetCargoManifests() => CargoManifest;
    
    /// <summary>
    /// Get the PortAuthorityOfficer.
    /// </summary>
    /// <returns>
    /// The PortAuthorityOfficer or null if not assigned yet.
    /// </returns>
    public PortAuthorityOfficer? GetPortAuthorityOfficer() => PortAuthorityOfficer;
    
    /// <summary>
    /// Get the Vessel.
    /// </summary>
    /// <returns>
    /// The Vessel.
    /// </returns>
    public Vessel GetVessel() => Vessel;
    
    /// <summary>
    /// Get the ShippingAgent.
    /// </summary>
    /// <returns>
    /// The ShippingAgent.
    /// </returns>
    public ShippingAgentRepresentative GetShippingAgentRepresentative() => ShippingAgentRepresentative;
    
    /// <summary>
    /// Get the Status.
    /// </summary>
    /// <returns>
    /// The Status.
    /// </returns>
    public VVNStatus GetStatus() => VVNStatus;
    
    /// <summary>
    /// Get the Dock.
    /// </summary>
    /// <returns>
    /// The Dock.
    /// </returns>
    public Dock? GetDock() => Dock;
    
    /// <summary>
    /// Add a Decision to the Vessel Visit Notification.
    /// Requires that a PortAuthorityOfficer is assigned to the VVN.
    /// </summary>
    public void AddDecision()
    {
        if (PortAuthorityOfficer == null)
            throw new InvalidOperationException("Cannot add a decision when PortAuthorityOfficer is not assigned.");

        Decisions.Add(new Decision(PortAuthorityOfficer.PortAuthorityOfficerId, VVNStatus, Reason));
    }
    
    /// <summary>
    /// Update the list of Decisions associated with the Vessel Visit Notification.
    /// </summary>
    /// <param name="decisions">
    /// New list of Decisions
    /// </param>
    public void UpdateDecisions(List<Decision> decisions)
    {
        Decisions = decisions;
    }
    
    /// <summary>
    /// Update the Status of the Vessel Visit Notification.
    /// </summary>
    /// <param name="status">
    /// New Status
    /// </param>
    public void UpdateStatus(VVNStatus status)
    {
        VVNStatus = status;
    }

    /// <summary>
    /// Update the Crew Manifest. In case of cargo type change or crew details update.
    /// </summary>
    /// <param name="crewManifest">
    /// New Crew Manifest
    /// </param>
    public void UpdateCrewManifest(CrewManifest crewManifest)
    { 
        CrewManifest = crewManifest;
    }

    /// <summary>
    /// Update the Date of Arrival of the Vessel Visit Notification.
    /// </summary>
    /// <param name="dateOfArrival">
    /// New Date of Arrival
    /// </param>
    public void UpdateDateOfArrival(Date dateOfArrival)
    {
        DateArrival = dateOfArrival;
        VerifyIfDatesAreValid(DateArrival, DateDeparture);
    }
    
    /// <summary>
    /// Update the Date of Departure of the Vessel Visit Notification.
    /// </summary>
    /// <param name="dateOfDeparture">
    /// New Date of Departure
    /// </param>
    public void UpdateDateOfDeparture(Date dateOfDeparture)
    {
        DateDeparture = dateOfDeparture;
        VerifyIfDatesAreValid(DateArrival, DateDeparture);
    }

    /// <summary>
    /// Update the Reason for approval or rejection of the Vessel Visit Notification.
    /// </summary>
    /// <param name="reason">
    /// New Reason
    /// </param>
    public void UpdateReason(Reason reason)
    {
        Reason = reason;
    }
    
    /// <summary>
    /// Update the list of Cargo Manifests associated with the Vessel Visit Notification.
    /// </summary>
    /// <param name="cargoManifests">
    /// New list of Cargo Manifests
    /// </param>
    public void UpdateCargoManifests(CargoManifest cargoManifests)
    {
        CargoManifest = cargoManifests;
    }
    
    /// <summary>
    /// Assign a Dock to the Vessel Visit Notification.
    /// </summary>
    /// <param name="dock">
    /// The Dock to assign
    /// </param>
    public void AssignDock(Dock dock)
    {
        Dock = dock;
    }
    
    /// <summary>
    /// Approve the Vessel Visit Notification.
    /// Requires that a PortAuthorityOfficer is assigned to the VVN; this method will set status, clear reason and add a decision.
    /// </summary>
    public void Approve()
    {
        if (PortAuthorityOfficer == null)
            throw new InvalidOperationException("Cannot approve VVN when PortAuthorityOfficer is not assigned.");

        VVNStatus = VVNStatus.Approved;
        Reason = null;
        AddDecision();
    }
    
    /// <summary>
    /// Assign a Port Authority Officer to the Vessel Visit Notification.
    /// </summary>
    /// <param name="portAuthorityOfficer">
    /// The Port Authority Officer to assign
    /// </param>
    public void AssignPortAuthorityOfficer(PortAuthorityOfficer portAuthorityOfficer)
    {
        PortAuthorityOfficer = portAuthorityOfficer;
    }
    
}