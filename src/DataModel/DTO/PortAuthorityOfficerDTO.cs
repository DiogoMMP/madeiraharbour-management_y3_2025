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
    /// Empty constructor for serialization/deserialization.
    /// </summary>
    public PortAuthorityOfficerDTO()
    {
        PortAuthorityOfficerId = string.Empty;
    }
    
    /// <summary>
    /// Constructor to initialize the PortAuthorityOfficerId.
    /// </summary>
    /// <param name="portAuthorityOfficerId">
    /// Unique identifier for the port authority officer.
    /// </param>
    public PortAuthorityOfficerDTO(string portAuthorityOfficerId)
    {
        PortAuthorityOfficerId = portAuthorityOfficerId;
    }
}