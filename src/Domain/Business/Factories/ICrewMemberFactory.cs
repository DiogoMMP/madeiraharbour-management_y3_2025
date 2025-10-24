using Domain.Model.Shared;
using Domain.Model.VesselVisitNotification.Entities;

namespace Domain.Factories;

public interface ICrewMemberFactory
{
    public CrewMember NewCrewMember(CitizenId citizenId, Nationality nationality, Name name);
}