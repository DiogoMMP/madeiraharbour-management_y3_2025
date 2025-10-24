using Domain.Model.Shared;
using Domain.Model.VesselVisitNotification.Entities;

namespace Domain.Factories;

/// <summary>
/// Interface for Crew Member Factory
/// </summary>
public class CrewMemberFactory : ICrewMemberFactory
{
    /// <summary>
    /// Factory method to create a new CrewMember instance.
    /// </summary>
    /// <param name="citizenId">
    /// The citizen ID of the crew member
    /// </param>
    /// <param name="nationality">
    /// The nationality of the crew member 
    /// </param>
    /// <param name="name">
    /// The name of the crew member
    /// </param>
    /// <returns>
    /// New CrewMember
    /// </returns>
    public CrewMember NewCrewMember(CitizenId citizenId, Nationality nationality, Name name)
    {
        return new CrewMember(citizenId, nationality, name);
    }
}