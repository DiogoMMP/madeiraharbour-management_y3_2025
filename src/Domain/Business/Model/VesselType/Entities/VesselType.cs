using System.ComponentModel.DataAnnotations;
using Domain.Model.Shared;
using Domain.Model.VesselType.ValueObjects;

namespace Domain.Model.VesselType.Entities;

/// <summary>
/// Represents a VesselType entity with properties for name, description, capacity, max rows, max bays, and max tiers.
/// Includes methods to access and update its details.
/// </summary>
public class VesselType
{
    /// <summary>
    /// Database-generated ID (for EF Core persistence only)
    /// </summary>
    public long Id { get; set; }

    /// <summary>
    /// Name of the vessel type.
    /// </summary>
    [Key]
    public VesselTypeName VesselTypeName { get; private set; } = null!;

    /// <summary>
    /// Description of the vessel type.
    /// </summary>
    public Description Description { get; private set; } = null!;

    /// <summary>
    /// Capacity of the vessel type.
    /// </summary>
    public Capacity Capacity { get; private set; } = null!;

    /// <summary>
    /// Maximum number of rows for this vessel type.
    /// </summary>
    public Rows MaxRows { get; private set; } = null!;

    /// <summary>
    /// Maximum number of bays for this vessel type.
    /// </summary>
    public Bays MaxBays { get; private set; } = null!;

    /// <summary>
    /// Maximum number of tiers for this vessel type.
    /// </summary>
    public Tiers MaxTiers { get; private set; } = null!;

    /// <summary>
    /// Protected constructor for ORM tools like Entity Framework.
    /// </summary>
    protected VesselType() { }

    /// <summary>
    /// Constructs a new VesselType entity with specified properties.
    /// </summary>
    /// <param name="name">The name of the vessel type.</param>
    /// <param name="description">The description of the vessel type.</param>
    /// <param name="capacity">The capacity of the vessel type.</param>
    /// <param name="maxRows">Maximum number of rows.</param>
    /// <param name="maxBays">Maximum number of bays.</param>
    /// <param name="maxTiers">Maximum number of tiers.</param>
    public VesselType(VesselTypeName name, Description description, Capacity capacity, Rows maxRows, Bays maxBays, Tiers maxTiers)
    {
            VesselTypeName = name;
            Description = description;
            Capacity = capacity;
            MaxRows = maxRows;
            MaxBays = maxBays;
            MaxTiers = maxTiers;
    }

    // ---------- GETTER METHODS ----------
    /// <summary>
    /// Gets the vessel type name.
    /// </summary>
    /// <returns>The VesselTypeName object.</returns>
    public VesselTypeName GetVesselTypeName() => VesselTypeName;

    /// <summary>
    /// Gets the vessel type description.
    /// </summary>
    /// <returns>The Description object.</returns>
    public Description GetDescription() => Description;

    /// <summary>
    /// Gets the vessel type capacity.
    /// </summary>
    /// <returns>The Capacity object.</returns>
    public Capacity GetCapacity() => Capacity;

    /// <summary>
    /// Gets the maximum number of rows.
    /// </summary>
    /// <returns>The Rows object.</returns>
    public Rows GetMaxRows() => MaxRows;

    /// <summary>
    /// Gets the maximum number of bays.
    /// </summary>
    /// <returns>The Bays object.</returns>
    public Bays GetMaxBays() => MaxBays;

    /// <summary>
    /// Gets the maximum number of tiers.
    /// </summary>
    /// <returns>The Tiers object.</returns>
    public Tiers GetMaxTiers() => MaxTiers;

    // ---------- UPDATE METHODS ----------
    /// <summary>
    /// Updates the vessel type name.
    /// </summary>
    /// <param name="vesselTypeName">The new VesselTypeName object.</param>
    public void UpdateVesselTypeName(VesselTypeName vesselTypeName) => VesselTypeName = vesselTypeName;

    /// <summary>
    /// Updates the vessel type description.
    /// </summary>
    /// <param name="description">The new Description object.</param>
    public void UpdateDescription(Description description) => Description = description;

    /// <summary>
    /// Updates the vessel type capacity.
    /// </summary>
    /// <param name="capacity">The new Capacity object.</param>
    public void UpdateCapacity(Capacity capacity) => Capacity = capacity;

    /// <summary>
    /// Updates the maximum number of rows.
    /// </summary>
    /// <param name="maxRows">The new Rows object.</param>
    public void UpdateMaxRows(Rows maxRows) => MaxRows = maxRows;

    /// <summary>
    /// Updates the maximum number of bays.
    /// </summary>
    /// <param name="maxBays">The new Bays object.</param>
    public void UpdateMaxBays(Bays maxBays) => MaxBays = maxBays;

    /// <summary>
    /// Updates the maximum number of tiers.
    /// </summary>
    /// <param name="maxTiers">The new Tiers object.</param>
    public void UpdateMaxTiers(Tiers maxTiers) => MaxTiers = maxTiers;
}
