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

    public StorageAreaModel(StorageArea storageArea, List<ContainerModel> containers)
    {
        StorageId = storageArea.StorageId.Value;
        Ocuppancy = storageArea.Ocuppancy.Value;
        StorageType =  storageArea.StorageType.ToString();
        Capacity = storageArea.Capacity.Value;
        Location = storageArea.Location.Value;
        Rows = storageArea.Rows.Value;
        Bays = storageArea.Bays.Value;
        Tiers = storageArea.Tiers.Value;
        Containers = containers;
    }
        
}
