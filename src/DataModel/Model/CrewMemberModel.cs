namespace DataModel.Model;

using DTO;
using Domain.Model.VesselVisitNotification.Entities;

/// <summary>
/// Persistence model for a crew member.
/// </summary>
public class CrewMemberModel
{
    
    public long Id { get; set; }
    
    /// <summary>
    /// Citizen ID of the crew member.
    /// </summary>
    public string CitizenId { get; set; } = string.Empty;
    
    /// <summary>
    /// Nationality code of the crew member.
    /// </summary>
    public string NationalityCode { get; set; } = string.Empty;
    
    /// <summary>
    /// Nationality name of the crew member.
    /// </summary>
    public string NationalityName { get; set; } = string.Empty;
    
    /// <summary>
    /// Name of the crew member.
    /// </summary>
    public string Name { get; set; } = string.Empty;

    /// <summary>
    /// Constructor for CrewMemberModel
    /// </summary>
    protected CrewMemberModel() { }

    /// <summary>
    /// Constructor for CrewMemberModel from Domain entity
    /// </summary>
    /// <param name="domain">
    /// Domain entity representing a crew member.
    /// </param>
    public CrewMemberModel(CrewMember domain)
    {
        CitizenId = domain.GetCitizenId().ToString();

        var nat = domain.GetNationality();
        NationalityCode = nat.Code;
        NationalityName = nat.Name ?? string.Empty;

        Name = domain.GetName().ToString() ?? string.Empty;
    }
}
