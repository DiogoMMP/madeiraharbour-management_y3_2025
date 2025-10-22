using Domain.Model.Dock.Entities;
using Domain.Model.Vessel.Entities;
using Domain.Model.VesselType.Entities;

namespace DataModel.Model;

/// <summary>
/// Data model representing a Vessel entity in the database.
/// </summary>
public class VesselModel
{
    /// <summary>
    /// Unique identifier for the vessel record (Database primary key).
    /// </summary>
    public long Id { get; set; }

    /// <summary>
    /// IMO (International Maritime Organization) number of the vessel.
    /// </summary>
    public string IMO { get; set; } = null!;
    
    /// <summary>
    /// Name of the vessel.
    /// </summary>
    public string VesselName { get; set; } = null!;

    /// <summary>
    /// Size of the vessel.
    /// </summary>
    public int Size { get; set; } = 0;
    
    /// <summary>
    /// Vessel type associated with this vessel.
    /// </summary>
    public VesselType VesselType { get; set; } = null!;
    
    /// <summary>
    /// Dock associated with this vessel.
    /// </summary>
    public Dock Dock { get; set; } = null!;

    /// <summary>
    /// Default constructor for ORM tools.
    /// </summary>
    public VesselModel() { }
    
    /// <summary>
    /// Constructor to create a VesselModel from a Vessel domain entity.
    /// </summary>
    /// <param name="vessel">The Vessel domain entity to be converted.</param>
    public VesselModel(Vessel vessel)
    {
        Id = vessel.Id;
        IMO = vessel.IMO.Value;
        VesselName = vessel.VesselName.Value;
        Size = vessel.GetVesselSize().teuValue;
        VesselType = vessel.VesselType;
        Dock = vessel.Dock;
    }
}