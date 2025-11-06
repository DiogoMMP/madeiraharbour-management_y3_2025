using Domain.Model.CargoManifest.Entities;
using Domain.Model.Dock.Entities;
using Domain.Model.PortAuthorityOfficer.Entities;
using Domain.Model.ShippingAgentRepresentative.Entities;
using Domain.Model.Vessel.Entities;
using Domain.Model.VesselVisitNotification.Entities;
using Domain.Model.VesselVisitNotification.ValueObjects;

namespace Domain.Factories;

public interface IVesselVisitNotificationFactory
{
    public VesselVisitNotification NewVesselVisitNotification(
        CrewManifest crewManifest,
        Date dateOfArrival,
        Date dateOfDeparture,
        CargoManifest cargoManifests,
        PortAuthorityOfficer? portAuthorityOfficer,
        Vessel vessel,
        ShippingAgentRepresentative shippingAgentRepresentative,
        int existingVVNCount
    );
    
    public VesselVisitNotification NewVesselVisitNotificationWithId(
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
        Dock? dock
    );
}