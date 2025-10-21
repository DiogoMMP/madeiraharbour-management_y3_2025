using System.ComponentModel.DataAnnotations;
using Domain.Model.Shared;
using Domain.Model.VesselType.ValueObjects;

namespace Domain.Model.VesselType.Entities;

public class VesselType
{
    /// <summary>
    /// only for ef core
    /// </summary>
    public long Id { get; set; }

    /// <summary>
    /// Name for the VesselType entity.
    /// </summary>    
    [Key]
    public VesselTypeName VesselTypeName { get; private set; } = null!;

    /// <summary>
    /// Description of the VesselType.
    /// </summary>
    public Description Description { get; private set; } = null!;

    /// <summary>
    /// Capacity of the VesselType.
    /// </summary>
    public Capacity Capacity { get; private set; } = null!;

    /// <summary>
    /// Max Rows of the VesselType.
    /// </summary>
    public Rows MaxRows { get; private set; } = null!;

    /// <summary>
    /// Max Bays of the VesselType
    /// </summary>
    public Bays MaxBays { get; private set; } = null!;

    /// <summary>
    /// Max Tiers of the VesselType
    /// </summary>
    public Tiers MaxTiers { get; private set; } = null!;

    /// <summary>
    /// Protected constructor for Entity Framework Core.
    /// </summary>
    protected VesselType() { }
    
    /// <summary>
    /// Constructor to create a new VesselType entity.
    /// </summary>
    /// <param name="name">The name of the vessel type.</param>
    /// <param name="description">The description of the vessel type.</param>
    /// <param name="capacity">The capacity of the vessel type.</param>
    /// <param name="maxRows">The maximum number of rows for the vessel type.</param>
    /// <param name="maxBays">The maximum number of bays for the vessel type.</param>
    /// <param name="maxTiers">The maximum number of tiers for the vessel type.</param>
    public VesselType(VesselTypeName name, Description description, Capacity capacity, Rows maxRows, Bays maxBays, Tiers maxTiers)
    {
        try
        {
            if (maxRows.Value*maxBays.Value*maxTiers.Value != capacity.Value)
            {
                VesselTypeName = name;
                Description = description;
                Capacity = capacity;
                MaxRows = maxRows;
                MaxBays = maxBays;
                MaxTiers = maxTiers;
            }
            else
            {
                throw new ArgumentException("Capacity must be equal to MaxRows * MaxBays * MaxTiers");
            }
        }
        catch (ArgumentException ex)
        {
            Console.WriteLine($"Invalid QualificationId: {ex.Message}");
            throw;
        }
    }
    
    /// <summary>
    /// Get the VesselType Name.
    /// </summary>
    /// <returns> The VesselType Name </returns>
    public VesselTypeName GetVesselTypeName() => VesselTypeName;
    
    /// <summary>
    /// Get the VesselType Description.
    /// </summary>
    /// <returns> The VesselType Description </returns>
    public Description GetDescription() => Description;     
    
    /// <summary>
    /// Get the VesselType Capacity.
    /// </summary>
    /// <returns> The VesselType Capacity </returns>
    public Capacity GetCapacity() => Capacity;  
    
    /// <summary>
    /// Get the VesselType Max Rows.
    /// </summary>
    /// <returns> The VesselType Max Rows </returns>
    public Rows GetMaxRows() => MaxRows;    
    
    /// <summary>
    /// Get the VesselType Max Bays.
    /// </summary>
    /// <returns> The VesselType Max Bays </returns>
    public Bays GetMaxBays() => MaxBays;    
    
    /// <summary>
    /// Get the VesselType Max Tiers.
    /// </summary>
    /// <returns> The VesselType Max Tiers </returns>
    public Tiers GetMaxTiers() => MaxTiers;
    
}