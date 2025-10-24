namespace DataModel.DTO;

/// <summary>
/// Data Transfer Object representing a crew manifest.
/// </summary>
public class CrewManifestDTO
{
    /// <summary>
    /// List of crew members in the manifest.
    /// </summary>
    public List<CrewMemberDTO>? CrewMembers { get; set; }
    
    /// <summary>
    /// Parameterless constructor for serialization/deserialization
    /// </summary>
    public CrewManifestDTO() { }
    
    /// <summary>
    /// Constructor to initialize properties
    /// </summary>
    /// <param name="crewMembers">
    /// List of crew members in the manifest.
    /// </param>
    public CrewManifestDTO(List<CrewMemberDTO>? crewMembers)
    {
        CrewMembers = crewMembers;
    }
}