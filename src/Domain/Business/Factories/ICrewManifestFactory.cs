using Domain.Model.VesselVisitNotification.Entities;
using Domain.Model.VesselVisitNotification.ValueObjects;

namespace Domain.Factories;

public interface ICrewManifestFactory
{
    public CrewManifest NewCrewManifest(
        VesselVisitNotificationId vesselVisitNotificationId,
        List<CrewMember> crewMembers
        );
}