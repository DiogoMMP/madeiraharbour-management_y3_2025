using Domain.Model.Dock.Entities;
using Domain.Model.VesselType.Entities;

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
    /// Vessel Types for this dock
    /// </summary>
    public List<VesselTypeModel> VesselTypes { get; set; } = new List<VesselTypeModel>();

    /// <summary>
    /// Constructor for DockDataModel
    /// </summary>
    protected DockDataModel() { }
    
    /// <summary>
    /// Constructor for DockDataModel from Dock entity
    /// </summary>
    public DockDataModel(Dock dock, List<VesselTypeModel> vesselTypes)
    {
        Id = dock.Id;

        DockId = dock.GetDockId().Value;
        DockName = dock.GetDockName().Value;
        Location = dock.GetLocation().Value;
        Length = dock.GetLength().Value;
        Depth = dock.GetDepth().Value;
        MaxDraft = dock.GetMaxDraft().Value;
        VesselTypes = vesselTypes;

    }
}