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
        // Ensure occupancy does not exceed capacity at construction time
        if (ocuppancy.Value > capacity.Value)
            throw new ArgumentException("Occupancy cannot exceed capacity.", nameof(ocuppancy));
        Ocuppancy = ocuppancy;
        StorageType = storageType;
        Capacity = capacity;
        Location = location;
        Rows = rows;
        Bays = bays;
        Tiers = tiers;
        Containers = containers;
    }
    
    // Update methods: validate to avoid inconsistent state
    public void UpdateOcuppancy(Ocuppancy ocuppancy)
    {
        if (ocuppancy == null) throw new ArgumentNullException(nameof(ocuppancy));
        if (Capacity != null && ocuppancy.Value > Capacity.Value)
            throw new ArgumentException("Occupancy cannot exceed capacity.", nameof(ocuppancy));
        Ocuppancy = ocuppancy;
    }

    public void UpdateOcuppancyWithValidation(Ocuppancy ocuppancy)
    {
        // kept for compatibility
        UpdateOcuppancy(ocuppancy);
    }

    public void UpdateStorageType(StorageType storageType) => StorageType = storageType;

    public void UpdateCapacity(Capacity capacity)
    {
        if (capacity == null) throw new ArgumentNullException(nameof(capacity));
        if (Ocuppancy != null && capacity.Value < Ocuppancy.Value)
            throw new ArgumentException("Capacity cannot be less than current occupancy.", nameof(capacity));
        Capacity = capacity;
    }

    public void UpdateLocation(Location location) => Location = location;
    public void UpdateRows(Rows rows) => Rows = rows;
    public void UpdateBays(Bays bays) => Bays = bays;
    public void UpdateTiers(Tiers tiers) => Tiers = tiers;
    
    public void UpdateContainers(List<Container.Entities.Container> containers)
    {
        if (containers == null || !containers.Any())
            throw new ArgumentException("Containers list cannot be null or empty.", nameof(containers));

        
        Containers.Clear();
        Containers.AddRange(containers);
    }

    /// <summary>
    /// Dock names that this storage area is allowed to serve. Empty list => serves entire port.
    /// </summary>
    public List<string> AllowedDockNames { get; private set; } = new List<string>();

    /// <summary>
    /// Distances from this storage area to docks (meters). Used for planning/optimization.
    /// Stored as a DockDistance value object (dictionary of dockName->distance).
    /// </summary>
    public DockDistance Distances { get; private set; } = DockDistance.Create(new Dictionary<string, decimal>());

    // Allowed docks helpers
    public void AddAllowedDock(string dockName)
    {
        if (string.IsNullOrWhiteSpace(dockName)) throw new ArgumentException("Dock name cannot be empty.", nameof(dockName));
        if (!AllowedDockNames.Contains(dockName, StringComparer.OrdinalIgnoreCase)) AllowedDockNames.Add(dockName);
    }

    public void RemoveAllowedDock(string dockName)
    {
        if (string.IsNullOrWhiteSpace(dockName)) return;
        AllowedDockNames.RemoveAll(d => string.Equals(d, dockName, StringComparison.OrdinalIgnoreCase));
    }

    public IReadOnlyList<string> GetAllowedDockNames() => AllowedDockNames.AsReadOnly();

    // Distance helpers
    /// <summary>
    /// Add or update a single dock distance (meters). If the dock already exists its distance is replaced.
    /// </summary>
    public void AddOrUpdateDistance(string dockName, decimal meters)
    {
        if (string.IsNullOrWhiteSpace(dockName)) throw new ArgumentException("Dock name cannot be empty.", nameof(dockName));
        if (meters < 0m) throw new ArgumentOutOfRangeException(nameof(meters), "Distance must be greater or equal to 0.");

        // Build a new dictionary copying existing distances (DockDistance exposes a Dictionary via Value)
        var existing = Distances?.Value ?? new Dictionary<string, decimal>(StringComparer.Ordinal);
        var dict = new Dictionary<string, decimal>(existing, StringComparer.Ordinal);
        dict[dockName.Trim()] = decimal.Round(meters, 3);
        Distances = DockDistance.Create(dict);
    }

    /// <summary>
    /// Replace the whole distances map with a validated one.
    /// </summary>
    public void SetDistances(IDictionary<string, decimal> distances)
    {
        Distances = DockDistance.Create(distances);
    }

    /// <summary>
    /// Returns a read-only copy of the distances dictionary.
    /// </summary>
    public IReadOnlyDictionary<string, decimal> GetDistances() => new Dictionary<string, decimal>(Distances?.Value ?? new Dictionary<string, decimal>(StringComparer.Ordinal), StringComparer.Ordinal);
 }
