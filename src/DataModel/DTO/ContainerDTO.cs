namespace DataModel.DTO;

/// <summary>
/// Data Transfer Object representing a shipping container.
/// </summary>
public class ContainerDTO
{
    /// <summary>
    /// Unique identifier for the container.
    /// </summary>
    public string ContainerId { get; set; } = string.Empty; 
    /// <summary>
    /// Cargo volume in TEU (Twenty-foot Equivalent Unit).
    /// </summary>
    public decimal CargoTeu { get; set; }
    /// <summary>
    /// Type of cargo contained within the container.
    /// </summary>
    public string CargoType { get; set; } = string.Empty; 
    /// <summary>
    /// Description of the container's contents.
    /// </summary>
    public string Description { get; set; } = string.Empty; 
    /// <summary>
    /// Row position of the container on the ship.
    /// </summary>
    public int Row { get; set; }
    /// <summary>
    /// Bay position of the container on the ship.
    /// </summary>
    public int Bay { get; set; }
    /// <summary>
    /// Tier position of the container on the ship.
    /// </summary>
    public int Tier { get; set; }
    /// <summary>
    /// Size of the container in TEU.
    /// </summary>
    public int SizeTeu { get; set; }
    
    /// <summary>
    /// Parameterless constructor for serialization/deserialization
    /// </summary>
    public ContainerDTO()
    {
        ContainerId = string.Empty;
        CargoType = string.Empty;
        Description = string.Empty;
    }
    /// <summary>
    /// Constructor to initialize all properties of the ContainerDTO.
    /// </summary>
    /// <param name="containerId">
    /// Unique identifier for the container.
    /// </param>
    /// <param name="cargoTeu">
    /// Cargo volume in TEU (Twenty-foot Equivalent Unit).
    /// </param>
    /// <param name="cargoType">
    /// Type of cargo contained within the container.
    /// </param>
    /// <param name="description">
    /// Description of the container's contents.
    /// </param>
    /// <param name="row">
    /// Row position of the container on the ship.
    /// </param>
    /// <param name="bay">
    /// Bay position of the container on the ship.
    /// </param>
    /// <param name="tier">
    /// Tier position of the container on the ship.
    /// </param>
    /// <param name="sizeTeu">
    /// Size of the container in TEU.
    /// </param>
    public ContainerDTO(string containerId, decimal cargoTeu, string cargoType, string description, int row, int bay, int tier, int sizeTeu)
    {
        ContainerId = containerId;
        CargoTeu = cargoTeu;
        CargoType = cargoType;
        Description = description;
        Row = row;
        Bay = bay;
        Tier = tier;
        SizeTeu = sizeTeu;
    }
}