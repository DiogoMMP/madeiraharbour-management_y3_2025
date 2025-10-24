using Domain.Model.Dock.Entities;
using Domain.Model.Shared;
using Domain.Model.Dock.ValueObjects;
using Domain.Model.VesselType.Entities;

namespace DataModel.DTO;

/// <summary>
/// Data Transfer Object (DTO) for the Dock entity.
/// </summary>
public class DockDTO
{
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
    public List<string> VesselTypes { get; set; } = new List<string>();
    
    /// <summary>
    /// Parameterless constructor for serialization/deserialization
    /// </summary>
    public DockDTO() { }

    /// <summary>
    /// Constructor to initialize properties
    /// </summary>
    /// <parameters>
    /// <param name="dockId">ID of the Dock</param>
    /// <param name="dockName">Name of the Dock</param>
    /// <param name="location">Location of the Dock</param>
    /// <param name="length">Length of the Dock</param>
    /// <param name="depth">Depth of the Dock</param>
    /// <param name="maxDraft">Maximum draft allowed at the Dock</param>
    /// <param name="vesselTypes">List of vessel types that can be accommodated at this dock</param>
    /// </parameters>
    public DockDTO(string dockId, string dockName, string location, decimal length, decimal depth, decimal maxDraft,
        List<string> vesselTypes)
    {
        DockId = dockId;
        DockName = dockName;
        Location = location;
        Length = length;
        Depth = depth;
        MaxDraft = maxDraft;
        VesselTypes = vesselTypes;
        
    }
}