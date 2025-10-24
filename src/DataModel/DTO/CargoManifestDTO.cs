namespace DataModel.DTO;

/// <summary>
/// Data Transfer Object representing a cargo manifest.
/// </summary>
public class CargoManifestDTO
{
    /// <summary>
    /// Indicates whether the cargo is currently being loaded.
    /// </summary>
    public bool Loading { get; set; } = false;
    /// <summary>
    /// Indicates whether the cargo is currently being unloaded.
    /// </summary>
    public bool Unloading { get; set; } = false;
    
    /// <summary>
    /// List of containers in the cargo manifest.
    /// </summary>
    public List<ContainerDTO> Containers { get; set; } = new List<ContainerDTO>();
    
    /// <summary>
    /// Parameterless constructor for serialization/deserialization
    /// </summary>
    public CargoManifestDTO() { }
    
    /// <summary>
    /// Constructor to initialize properties
    /// </summary>
    /// <param name="loading">
    /// Indicates whether the cargo is currently being loaded.
    /// </param>
    /// <param name="unloading">
    /// Indicates whether the cargo is currently being unloaded.
    /// </param>
    /// <param name="containers">
    /// List of containers in the cargo manifest.
    /// </param>
    public CargoManifestDTO(bool loading, bool unloading, List<ContainerDTO> containers)
    {
        Loading = loading;
        Unloading = unloading;
        Containers = containers;
    }
}