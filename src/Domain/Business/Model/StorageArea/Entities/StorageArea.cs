using System.ComponentModel.DataAnnotations;
using Domain.Model.Shared;
using Domain.Model.StorageArea.ValueObjects;

namespace Domain.Model.StorageArea.Entities;

public class StorageArea
{
      /// <summary>
    /// For persistence only, the database-generated ID.
    /// </summary>
    public long Id { get; set; }

    /// <summary>
    /// International Maritime Organization number.
    /// </summary>
    [Key] 
    public StorageId StorageId{ get; private set; } = null!;

    /// <summary>
    /// Name of the vessel.
    /// </summary>
    public Ocuppancy Ocuppancy{ get; private set; } = null!;

    /// <summary>
    /// Size of the vessel.
    /// </summary>
    public StorageType StorageType{ get; private set; } = null!;

    /// <summary>
    /// Type of the vessel.
    /// </summary>
    public Capacity Capacity{ get; private set; } = null!;

    /// <summary>
    /// Dock assigned to the vessel.
    /// </summary>
    public Location Location{ get; private set; } = null!;

    /// <summary>
    /// Dock assigned to the vessel.
    /// </summary>
    public Rows Rows{ get; private set; } = null!;

    /// <summary>
    /// Dock assigned to the vessel.
    /// </summary>
    public Bays Bays{ get; private set; } = null!;
    
    public Tiers Tiers{ get; private set; } = null!;
    
    public List<Container.Entities.Container> Containers { get; private set; }

    /// <summary>
    /// Empty constructor for ORM tools.
    /// </summary>
    private StorageArea()
    {
        Containers = new List<Container.Entities.Container>();

    }

    /// <summary>
    /// Constructs a Vessel with the specified details.
    /// </summary>
    public StorageArea(StorageId storageId, Ocuppancy ocuppancy, StorageType storageType, Capacity capacity, Location location, Rows rows, Bays bays, Tiers tiers, List<Container.Entities.Container> containers)
    {
        StorageId = storageId;
        Ocuppancy = ocuppancy;
        StorageType = storageType;
        Capacity = capacity;
        Location = location;
        Rows = rows;
        Bays = bays;
        Tiers = tiers;
        Containers = containers;
    }
    
    public void UpdateOcuppancy(Ocuppancy ocuppancy) => Ocuppancy = ocuppancy;
    public void UpdateStorageType(StorageType storageType) => StorageType = storageType;
    public void UpdateCapacity(Capacity capacity) => Capacity = capacity;
    public void UpdateLocation(Location location) => Location = location;
    public void UpdateRows(Rows rows) => Rows = rows;
    public void UpdateBays(Bays bays) => Bays = bays;
    public void UpdateTiers(Tiers tiers) => Tiers = tiers;
    
    public void UpdateContainers(List<Container.Entities.Container> containers)
    {
        if (containers == null || !containers.Any())
            throw new ArgumentException("Dock must have at least one allowed vessel type.", nameof(containers));

        
        Containers.Clear();
        Containers.AddRange(containers);
    }
}