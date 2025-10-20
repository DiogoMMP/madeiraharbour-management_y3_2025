using Domain.Model.Vessel.Entities;

namespace DataModel.Model;

/// <summary>
/// Data model representing a qualification.
/// </summary>
public class VesselModel
{
    /// <summary>
    /// Unique identifier for the qualification record. (Database primary key)
    /// </summary>
    public long Id { get; set; }

    /// <summary>
    /// Unique identifier for the qualification.
    /// </summary>
    public string IMO { get; set; } = null!;
    
    /// <summary>
    /// Name of the qualification.
    /// </summary>
    public string VesselName { get; set; } = null!;

    public int Size { get; set; } = 0!;
    
    /// <summary>
    /// Default constructor for ORM tools.
    /// </summary>
    public VesselModel() { }
    
    /// <summary>
    /// Constructor to create a QualificationDataModel from a Qualification domain entity.
    /// </summary>
    /// <param name="qualification">
    /// The Qualification domain entity to be converted.
    /// </param> 
    public VesselModel(Vessel vessel)
    {
        Id = vessel.Id;
        if (vessel.IMO != null) IMO = vessel.IMO.Value;
        if (vessel.VesselName != null) VesselName = vessel.VesselName.Value;
        Size = vessel.GetVesselSize().teuValue;
    }
}