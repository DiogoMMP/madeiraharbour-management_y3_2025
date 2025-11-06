using Domain.Model.CargoManifest.Entities;
using Domain.Model.Dock.Entities;
using Domain.Model.PortAuthorityOfficer.Entities;
using Domain.Model.ShippingAgentRepresentative.Entities;
using Domain.Model.Vessel.Entities;
using Domain.Model.VesselVisitNotification.Entities;
using Domain.Model.VesselVisitNotification.ValueObjects;

namespace Domain.Factories;

/// <summary>
/// Factory class for creating Vessel Visit Notification (VVN) instances.
/// </summary>
public class VesselVisitNotificationFactory : IVesselVisitNotificationFactory
{
    /// <summary>
    /// Creates a new Vessel Visit Notification (VVN) with the provided details.
    /// </summary>
    /// <param name="crewManifest">
    /// The crew manifest associated with the Vessel Visit Notification.
    /// </param>
    /// <param name="dateOfArrival">
    /// The date of arrival of the vessel.
    /// </param>
    /// <param name="dateOfDeparture">
    /// The date of departure of the vessel.
    /// </param>
    /// <param name="cargoManifests">
    /// The cargo manifests associated with the Vessel Visit Notification.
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
    /// <returns>
    /// A new instance of VesselVisitNotification populated with the provided details.
    /// </returns>
    public VesselVisitNotification NewVesselVisitNotification(CrewManifest crewManifest, Date dateOfArrival, Date dateOfDeparture,
        CargoManifest cargoManifests, PortAuthorityOfficer? portAuthorityOfficer, Vessel vessel,
        ShippingAgentRepresentative shippingAgentRepresentative, int existingVVNCount)
    {
        return new VesselVisitNotification(
            crewManifest,
            dateOfArrival,
            dateOfDeparture,
            cargoManifests,
            portAuthorityOfficer,
            vessel,
            shippingAgentRepresentative,
            existingVVNCount
        );
    }

    /// <summary>
    /// Creates a new Vessel Visit Notification (VVN) with an existing VVN ID and provided details.
    /// </summary>
    /// <param name="existingVesselVisitNotificationId">
    /// The existing Vessel Visit Notification ID.
    /// </param>
    /// <param name="crewMembers">
    /// The list of crew members associated with the Vessel Visit Notification.
    /// </param>
    /// <param name="dateOfArrival">
    /// The date of arrival of the vessel.
    /// </param>
    /// <param name="dateOfDeparture">
    /// The date of departure of the vessel.
    /// </param>
    /// <param name="cargoManifests">
    /// The cargo manifests associated with the Vessel Visit Notification.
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
    /// <param name="decisions">
    /// The list of decisions made regarding the Vessel Visit Notification.
    /// </param>
    /// <param name="vvnStatus">
    /// The status of the Vessel Visit Notification.
    /// </param>
    /// <param name="reason">
    /// The reason for approval or rejection of the Vessel Visit Notification, if applicable.
    /// </param>
    /// <param name="dock">
    /// The dock assigned to the vessel, if applicable.
    /// </param>
    /// <returns>
    /// A new instance of VesselVisitNotification populated with the provided details and existing ID.
    /// </returns>
    public VesselVisitNotification NewVesselVisitNotificationWithId(VesselVisitNotificationId existingVesselVisitNotificationId,
        List<CrewMember> crewMembers, Date dateOfArrival, Date dateOfDeparture, CargoManifest cargoManifests,
        PortAuthorityOfficer? portAuthorityOfficer, Vessel vessel, ShippingAgentRepresentative shippingAgentRepresentative,
        List<Decision> decisions, VVNStatus vvnStatus, Reason? reason, Dock? dock)
    {
        return new VesselVisitNotification(
            existingVesselVisitNotificationId,
            crewMembers,
            dateOfArrival,
            dateOfDeparture,
            cargoManifests,
            portAuthorityOfficer != null ? portAuthorityOfficer : null,
            vessel,
            shippingAgentRepresentative,
            decisions,
            vvnStatus,
            reason,
            dock
        );
    }
}