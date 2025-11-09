namespace DataModel.Model;

using Domain.Model.Container.Entities;


/// <summary>
/// Persistence model for a container.
/// </summary>
public class ContainerModel
{
    /// <summary>
    /// Database-generated numeric Id (primary key)
    /// </summary>
    public long Id { get; set; }

    /// <summary>
    /// Container ID (business identifier)
    /// </summary>
    public string ContainerId { get; set; } = string.Empty;
    /// <summary>
    /// Cargo TEU.
    /// </summary>
    public decimal CargoTeu { get; set; }
    /// <summary>
    /// Cargo type.
    /// </summary>
    public string CargoType { get; set; } = string.Empty;
    /// <summary>
    /// Description of the container.
    /// </summary>
    public string Description { get; set; } = string.Empty;
    /// <summary>
    /// Row position of the container.
    /// </summary>
    public int Row { get; set; }
    /// <summary>
    /// Bay position of the container.
    /// </summary>
    public int Bay { get; set; }
    /// <summary>
    /// Tier position of the container.
    /// </summary>
    public int Tier { get; set; }
    /// <summary>
    /// Size of the container in TEU.
    /// </summary>
    public int SizeTeu { get; set; }

    /// <summary>
    /// Foreign key to owning CargoManifestModel.
    /// </summary>
    public long CargoManifestId { get; set; }

    /// <summary>
    /// Navigation back to owning CargoManifest.
    /// </summary>
    public CargoManifestModel? CargoManifest { get; set; }

    /// <summary>
    /// Constructor for ContainerModel
    /// </summary>
    protected ContainerModel() { }
    
    /// <summary>
    /// Constructs a ContainerModel from a Container domain entity.
    /// </summary>
    /// <param name="domain">
    /// The Container domain entity to construct the model from.
    /// </param>
    public ContainerModel(Container domain)
    {
        ContainerId = domain.GetContainerId().ToString();
        CargoTeu = domain.GetCargo().Teu;
        CargoType = domain.GetCargoType().ToString();
        Description = domain.GetDescription().ToString();
        Row = domain.GetRow().Value;
        Bay = domain.GetBay().Value;
        Tier = domain.GetTier().Value;
        SizeTeu = domain.GetSize().teuValue;
    }
}
