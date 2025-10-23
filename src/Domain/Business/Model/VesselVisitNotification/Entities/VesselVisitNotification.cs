namespace Domain.Model.VesselVisitNotification.Entities;

using System.ComponentModel.DataAnnotations;
using ValueObjects;
using CargoManifest.Entities;
using PortAuthorityOfficer.Entities;
using Vessel.Entities;
using ShippingAgentRepresentative.Entities;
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
    public VesselVisitNotificationId VesselVisitNotificationId { get; private set; } = null!;
    
    /// <summary>
    /// Status of the Vessel Visit Notification.
    /// </summary>
    public VVNStatus VVNStatus { get; private set; }
    
    /// <summary>
    /// Crew manifest associated with the Vessel Visit Notification.
    /// </summary>
    public CrewManifest CrewManifest { get; private set; } = null!;
    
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
    /// Timestamp of the events related to the Vessel Visit Notification.
    /// </summary>
    public Timestamp Timestamp { get; private set; }
    
    /// <summary>
    /// List of cargo manifests associated with the Vessel Visit Notification. Minimum 0 and maximum 2.
    /// </summary>
    public CargoManifest CargoManifest { get; private set; }
    
    /// <summary>
    /// Port Authority Officer associated with the Vessel Visit Notification.
    /// </summary>
    public PortAuthorityOfficer PortAuthorityOfficer { get; private set; } = null!;
    
    /// <summary>
    /// The vessel making the visit associated with the Vessel Visit Notification.
    /// </summary>
    public Vessel Vessel { get; private set; } = null!;
    
    /// <summary>
    /// Shipping Agent associated with the Vessel Visit Notification.
    /// </summary>
    public ShippingAgentRepresentative ShippingAgentRepresentative { get; private set; } = null!;
    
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
        Timestamp = null!;
        CargoManifest = null!;
        PortAuthorityOfficer = null!;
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
    /// The port authority officer overseeing the vessel visit.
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
        PortAuthorityOfficer portAuthorityOfficer,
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
        VVNStatus = VVNStatus.InProgress;
        CargoManifest = cargoManifests;
        PortAuthorityOfficer = portAuthorityOfficer;
        Vessel = vessel;
        ShippingAgentRepresentative = shippingAgentRepresentative;
        Timestamp = new Timestamp();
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
    /// Get the Timestamp.
    /// </summary>
    /// <returns>
    /// The Timestamp.
    /// </returns>
    public Timestamp? GetTimestamp() => Timestamp;
    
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
    /// The PortAuthorityOfficer.
    /// </returns>
    public PortAuthorityOfficer GetPortAuthorityOfficer() => PortAuthorityOfficer;
    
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
    /// Update the Timestamp of the Vessel Visit Notification to the current time.
    /// </summary>
    public void UpdateTimestamp()
    {
        Timestamp.Update();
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
    /// Update the Timestamp of the Vessel Visit Notification.
    /// </summary>
    /// <param name="timestamp">
    /// New Timestamp
    /// </param>
    public void UpdateTimestamp(Timestamp timestamp)
    {
        Timestamp = timestamp;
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
    
}