namespace DataModel.DTO;

/// <summary>
/// Data Transfer Object representing a crew member.
/// </summary>
public class CrewMemberDTO
{
    /// <summary>
    /// Citizen identification number.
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
    
    public CrewMemberDTO()
    {
    }

    /// <summary>
    /// Constructor to initialize properties
    /// </summary>
    /// <param name="citizenId">
    /// Citizen identification number.
    /// </param>
    /// <param name="nationalityCode">
    /// Nationality code of the crew member.
    /// </param>
    /// <param name="nationalityName">
    /// Nationality name of the crew member.
    /// </param>
    /// <param name="name">
    /// Name of the crew member.
    /// </param>
    public CrewMemberDTO(string citizenId, string nationalityCode, string nationalityName, string name)
    {
        CitizenId = citizenId;
        NationalityCode = nationalityCode;
        NationalityName = nationalityName;
        Name = name;
    }
    
}