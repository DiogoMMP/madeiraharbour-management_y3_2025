using Domain.Model.VesselVisitNotification.Entities;
using Domain.Model.VesselVisitNotification.ValueObjects;

namespace Domain.Factories;

/// <summary>
/// Factory for creating CrewManifest instances
/// </summary>
public class CrewManifestFactory : ICrewManifestFactory
{
    /// <summary>
    /// Factory method to create a new CrewManifest instance.
    /// </summary>
    /// <param name="vesselVisitNotificationId">
    /// Vessel Visit Notification Id
    /// </param>
    /// <param name="crewMembers">
    /// List of Crew Members
    /// </param>
    /// <returns>
    /// New CrewManifest
    /// </returns>
    public CrewManifest NewCrewManifest(VesselVisitNotificationId vesselVisitNotificationId, List<CrewMember> crewMembers)
    {
        return new CrewManifest(crewMembers, vesselVisitNotificationId);
    }
}