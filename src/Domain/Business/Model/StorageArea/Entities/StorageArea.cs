namespace Domain.Model.StorageArea.Entities;

using System.ComponentModel.DataAnnotations;
using Shared;
using ValueObjects;
using Domain.Model.Container.Entities;
using DockDistance;

public class StorageArea
{
    /// <summary>
    /// For persistence only, the database-generated ID.
    /// </summary>
    public long Id { get; set; }

    [Key] public StorageId StorageId { get; private set; } = null!;

    public Ocuppancy Ocuppancy { get; private set; } = null!;
    public StorageType StorageType { get; private set; } = null!;
    public Capacity Capacity { get; private set; } = null!;
    public Location Location { get; private set; } = null!;
    public Rows Rows { get; private set; } = null!;
    public Bays Bays { get; private set; } = null!;
    public Tiers Tiers { get; private set; } = null!;

    public List<Container> Containers { get; private set; }

    private StorageArea()
    {
        Containers = new List<Container>();
    }

    public StorageArea(StorageId storageId, Ocuppancy ocuppancy, StorageType storageType, Capacity capacity,
        Location location, Rows rows, Bays bays, Tiers tiers, List<Container> containers)
    {
        StorageId = storageId;
        if (ocuppancy.Value > capacity.Value)
            throw new ArgumentException("Occupancy cannot exceed capacity.", nameof(ocuppancy));
        Ocuppancy = ocuppancy;
        StorageType = storageType;
        Capacity = capacity;
        Location = location;
        Rows = rows;
        Bays = bays;
        Tiers = tiers;
        Containers = containers ?? new List<Container>();
    }

    /// <summary>
    /// Replace the container list for this storage area.
    /// If containers is null the method does nothing.
    /// </summary>
    public void UpdateContainers(List<Container> containers)
    {
        if (containers == null) return;
        Containers = new List<Container>(containers);
    }

    // Update methods: validate to avoid inconsistent state
    public void UpdateOcuppancy(Ocuppancy ocuppancy)
    {
        if (ocuppancy == null) throw new ArgumentNullException(nameof(ocuppancy));
        if (Capacity != null && ocuppancy.Value > Capacity.Value)
            throw new ArgumentException("Occupancy cannot exceed capacity.", nameof(ocuppancy));
        Ocuppancy = ocuppancy;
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

    public List<string> AllowedDockNames { get; private set; } = new List<string>();
    public DockDistance Distances { get; private set; } = DockDistance.Create(new Dictionary<string, decimal>());

    public void AddAllowedDock(string dockName)
    {
        if (string.IsNullOrWhiteSpace(dockName))
            throw new ArgumentException("Dock name cannot be empty.", nameof(dockName));
        if (!AllowedDockNames.Contains(dockName, StringComparer.OrdinalIgnoreCase)) AllowedDockNames.Add(dockName);
    }

    public void RemoveAllowedDock(string dockName)
    {
        if (string.IsNullOrWhiteSpace(dockName)) return;
        AllowedDockNames.RemoveAll(d => string.Equals(d, dockName, StringComparison.OrdinalIgnoreCase));
    }

    public IReadOnlyList<string> GetAllowedDockNames() => AllowedDockNames.AsReadOnly();

    public void AddOrUpdateDistance(string dockName, decimal meters)
    {
        if (string.IsNullOrWhiteSpace(dockName))
            throw new ArgumentException("Dock name cannot be empty.", nameof(dockName));
        if (meters < 0m)
            throw new ArgumentOutOfRangeException(nameof(meters), "Distance must be greater or equal to 0.");

        var existing = Distances?.Value ?? new Dictionary<string, decimal>(StringComparer.Ordinal);
        var dict = new Dictionary<string, decimal>(existing, StringComparer.Ordinal);
        dict[dockName.Trim()] = decimal.Round(meters, 3);
        Distances = DockDistance.Create(dict);
    }

    public void SetDistances(IDictionary<string, decimal> distances)
    {
        Distances = DockDistance.Create(distances);
    }

    public IReadOnlyDictionary<string, decimal> GetDistances() => new Dictionary<string, decimal>(
        Distances?.Value ?? new Dictionary<string, decimal>(StringComparer.Ordinal), StringComparer.Ordinal);
}