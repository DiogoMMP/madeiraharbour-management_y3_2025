namespace DataModel.Model;

/// <summary>
/// Data model representing vessel type information.
/// </summary>
public class VesselTypeDataModel
{
    /// <summary>
    /// only of ef core
    /// </summary>
    public long Id { get; set; }
    
    /// <summary>
    /// Name for the VesselType entity.
    /// </summary>
    public string VesselTypeName { get; set; } = string.Empty;
    
    /// <summary>
    /// Description of the VesselType.
    /// </summary>
    public string Description { get; set; } = string.Empty;
    
    /// <summary>
    /// Capacity of the VesselType.
    /// </summary>
    public int Capacity { get; set; }
    
    /// <summary>
    /// Max Rows of the VesselType.
    /// </summary>
    public int MaxRows { get; set; }
    
    /// <summary>
    /// Max Bays of the VesselType
    /// </summary>
    public int MaxBays { get; set; }
    
    /// <summary>
    /// Max Tiers of the VesselType
    /// </summary>
    public int MaxTiers { get; set; }
    
    /// <summary>
    /// Constructor for VesselTypeDataModel
    /// </summary>
    public VesselTypeDataModel() { }
    
    /// <summary>
    /// Constructor for VesselTypeDataModel
    /// </summary>
    /// <param name="vesselTypeName">The name of the vessel type.</param>
    /// <param name="description">The description of the vessel type.</param>
    /// <param name="capacity">The capacity of the vessel type.</param>
    /// <param name="maxRows">The maximum number of rows for the vessel type.</param>
    /// <param name="maxBays">The maximum number of bays for the vessel type.</param>
    /// <param name="maxTiers">The maximum number of tiers for the vessel type.</param>
    public VesselTypeDataModel(string vesselTypeName, string description, int capacity, int maxRows, int maxBays, int maxTiers)
    {
        VesselTypeName = vesselTypeName;
        Description = description;
        Capacity = capacity;
        MaxRows = maxRows;
        MaxBays = maxBays;
        MaxTiers = maxTiers;
    }
}