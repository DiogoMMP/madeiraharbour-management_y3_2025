namespace DataModel.DTO;

/// <summary>
/// Data Transfer Object representing a port authority officer.
/// </summary>
public class PortAuthorityOfficerDTO
{
    /// <summary>
    /// Unique identifier for the port authority officer.
    /// </summary>
    public string PortAuthorityOfficerId { get; set; }

    /// <summary>
    /// The officer name.
    /// </summary>
    public string Name { get; set; }
    
    /// <summary>
    /// Empty constructor for serialization/deserialization.
    /// </summary>
    public PortAuthorityOfficerDTO()
    {
        PortAuthorityOfficerId = string.Empty;
        Name = string.Empty;
    }
    
    /// <summary>
    /// Constructor to initialize the PortAuthorityOfficerId and Name.
    /// </summary>
    /// <param name="portAuthorityOfficerId">
    /// Unique identifier for the port authority officer.
    /// </param>
    /// <param name="name">
    /// The officer name.
    /// </param>
    public PortAuthorityOfficerDTO(string portAuthorityOfficerId, string name)
    {
        PortAuthorityOfficerId = portAuthorityOfficerId;
        Name = name;
    }
}