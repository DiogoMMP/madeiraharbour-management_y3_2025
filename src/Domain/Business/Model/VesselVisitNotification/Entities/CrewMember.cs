using System.ComponentModel.DataAnnotations;
using Domain.Model.Shared;

namespace Domain.Model.VesselVisitNotification.Entities;

/// <summary>
/// Represents a Crew Member entity.
/// </summary>
public class CrewMember
{
    /// <summary>
    /// ORM identifier
    /// </summary>
    private long Id { get; set; }
    
    /// <summary>
    /// The citizen ID of the crew member
    /// </summary>
    [Key]
    public CitizenId CitizenId { get; set; }

    /// <summary>
    /// The nationality of the crew member
    /// </summary>
    public Nationality Nationality { get; set; }
    
    /// <summary>
    /// The name of the crew member
    /// </summary>
    public Name Name { get; set; }
    
    /// <summary>
    /// Private constructor for ORM
    /// </summary>
    private CrewMember () { 
        // For ORM - initialize non-nullable properties to satisfy nullable analysis
        CitizenId = null!;
        Nationality = null!;
        Name = null!;
    }

    /// <summary>
    /// Constructor for CrewMember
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
    public CrewMember(CitizenId citizenId, Nationality nationality, Name name)
    {
        CitizenId = citizenId;
        Nationality = nationality;
        Name = name;
    }
    
    /// <summary>
    /// Get the name of the crew member
    /// </summary>
    /// <returns></returns>
    public Name GetName()
    {
        return Name;
    }
    
    /// <summary>
    /// Get the citizen ID of the crew member
    /// </summary>
    /// <returns>
    /// The citizen ID of the crew member
    /// </returns>
    public CitizenId GetCitizenId()
    {
        return CitizenId;
    }

    /// <summary>
    /// Get the nationality of the crew member
    /// </summary>
    /// <returns>
    /// The nationality of the crew member
    /// </returns>
    public Nationality GetNationality()
    {
        return Nationality;

    }

}