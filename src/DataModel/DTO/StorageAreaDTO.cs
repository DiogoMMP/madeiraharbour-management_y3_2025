namespace DataModel.DTO;

public class StorageAreaDto
{
    public string StorageId { get; set; } = null!;
    
    public int Ocuppancy { get; set; } = 0;
    
    public string StorageType { get; set; } = null!;
    
    public int Capacity { get; set; } = 0;
    
    public string Location { get; set; } = null!;
    
    public int Rows { get; set; }
    
    public int Bays { get; set; }
    
    public int Tiers { get; set; }

    // Allow null when there are no containers associated with the storage area.
    public List<string>? ContainerId { get; set; }

    // Distances in meters from this storage area to docks: dockName -> meters
    public Dictionary<string, decimal> Distances { get; set; } = new Dictionary<string, decimal>();

    public StorageAreaDto(string storageId, int ocuppancy, string storageType, int capacity, string location, int rows, int bays, int tiers, List<string>? containerId)
    {
        StorageId = storageId;
        Ocuppancy = ocuppancy;
        StorageType = storageType;
        Capacity = capacity;
        Location = location;
        Rows = rows;
        Bays = bays;
        Tiers = tiers;
        // Accept null to represent absence of containers
        ContainerId = containerId;
        Distances = new Dictionary<string, decimal>();
    }

    // Parameterless ctor for model binding / deserialization
    public StorageAreaDto() { }
}

/// <summary>
/// DTO used for creating a StorageArea via the API. It intentionally omits container identifiers
/// because containers are associated separately and are optional at creation time.
/// This type is colocated here to keep related DTOs together.
/// </summary>
public class StorageAreaCreateDto
{
    public string StorageId { get; set; } = null!;
    public int Ocuppancy { get; set; }
    public string StorageType { get; set; } = null!;
    public int Capacity { get; set; }
    public string Location { get; set; } = null!;
    public int Rows { get; set; }
    public int Bays { get; set; }
    public int Tiers { get; set; }

    // Removed Distances from create DTO: distances should only be set via the dedicated PUT endpoints.

    // Parameterless constructor for model binding
    public StorageAreaCreateDto() { }
}

// DTO used for update operations. It deliberately omits Distances so distances can only be changed
// via the dedicated distance endpoints.
public class StorageAreaUpdateDto
{
    public string StorageId { get; set; } = null!;
    public int Ocuppancy { get; set; }
    public string StorageType { get; set; } = null!;
    public int Capacity { get; set; }
    public string Location { get; set; } = null!;
    public int Rows { get; set; }
    public int Bays { get; set; }
    public int Tiers { get; set; }
    
    public StorageAreaUpdateDto() { }
}
