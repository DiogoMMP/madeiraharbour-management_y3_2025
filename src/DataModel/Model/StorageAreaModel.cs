using Domain.Model.StorageArea.Entities;

namespace DataModel.Model;

public class StorageAreaModel
{
    public long Id { get; set; }
    public string StorageId { get; set; } = null!;
        
    public int Ocuppancy { get; set; } = 0!;
        
    public string StorageType { get; set; } = null!;
        
    public int Capacity { get; set; } = 0!;
        
    public string Location { get; set; } = null!;
        
    public int Rows { get; set; }
        
    public int Bays { get; set; }
        
    public int Tiers { get; set; }
    public List<ContainerModel> Containers { get; set; } = new List<ContainerModel>();

    // JSON-serialized distances map: dockName -> meters
    public string Distances { get; set; } = string.Empty;

    // Parameterless constructor required by EF Core for materialization
    public StorageAreaModel()
    {
        Containers = new List<ContainerModel>();
        Distances = string.Empty;
    }

    // Removed public constructor that accepted domain objects because EF Core attempted to use it
    // for materialization and failed to bind non-mapped domain parameters. Provide a factory
    // method instead which mappers can call to create a model from a domain entity.

    public static StorageAreaModel FromDomain(StorageArea storageArea, List<ContainerModel> containers)
    {
        var model = new StorageAreaModel();

        model.StorageId = storageArea.StorageId.Value;
        model.Ocuppancy = storageArea.Ocuppancy.Value;
        model.StorageType = storageArea.StorageType.ToString();
        model.Capacity = storageArea.Capacity.Value;
        model.Location = storageArea.Location.Value;
        model.Rows = storageArea.Rows.Value;
        model.Bays = storageArea.Bays.Value;
        model.Tiers = storageArea.Tiers.Value;
        model.Containers = containers ?? new List<ContainerModel>();

        return model;
    }
        
}
