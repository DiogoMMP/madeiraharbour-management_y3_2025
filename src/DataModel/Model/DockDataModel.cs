using Domain.Model.Dock.Entities;

namespace DataModel.Model;

/// <summary>
/// Data model for Dock entity
/// </summary>
public class DockDataModel
{
    /// <summary>
    /// only of ef core
    /// </summary>
    public long Id { get; set; }

    /// <summary>
    /// ID for the Dock entity.
    /// </summary>
    public string DockId { get; set; } = string.Empty;
    
    /// <summary>
    /// Name of the Dock.
    /// </summary>
    public string DockName { get; set; } = string.Empty;
    
    /// <summary>
    /// Location of the Dock.
    /// </summary>
    public string Location { get; set; } = string.Empty;
    
    /// <summary>
    /// Length of the Dock.
    /// </summary>
    public decimal Length { get; set; }
    
    /// <summary>
    /// Depth of the Dock.
    /// </summary>
    public decimal Depth { get; set; }
    
    /// <summary>
    /// Maximum draft allowed at the Dock.
    /// </summary>
    public decimal MaxDraft { get; set; }
    
    /// <summary>
    /// Relative distance for this dock to storage areas.
    /// </summary>
    public Dictionary<string, decimal> DockDistance { get; set; } = new Dictionary<string, decimal>();
    
    /// <summary>
    /// Vessel Types for this dock
    /// </summary>
    public List<VesselTypeDataModel> VesselTypes { get; set; } = new List<VesselTypeDataModel>();

    /// <summary>
    /// Constructor for DockDataModel
    /// </summary>
    public DockDataModel() { }
    
    /// <summary>
    /// Constructor for DockDataModel from Dock entity
    /// </summary>
    public DockDataModel(Dock dock)
    {
        Id = dock.Id;

        DockId = dock.GetDockId().Value;
        DockName = dock.GetDockName().Value;
        Location = dock.GetLocation().Value;
        Length = dock.GetLength().Value;
        Depth = dock.GetDepth().Value;
        MaxDraft = dock.GetMaxDraft().Value;
        DockDistance = dock.GetDockDistance().Value;
        VesselTypes = new List<VesselTypeDataModel>();

    }
}