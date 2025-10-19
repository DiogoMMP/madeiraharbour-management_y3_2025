using Domain.Model.Dock.Entities;
using Domain.Model.Shared;
using Domain.Model.Dock.ValueObjects;
using Domain.Model.VesselType.Entities;

namespace Application.DTO;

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
    /// Relative distance for this dock to storage areas.
    /// </summary>
    public Dictionary<string, decimal> DockDistance { get; set; } = new Dictionary<string, decimal>();
    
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
    /// <param name="dockDistance">Relative distances to storage areas</param>
    /// <param name="vesselTypes">List of vessel types that can be accommodated at this dock</param>
    /// </parameters>
    public DockDTO(string dockId, string dockName, string location, decimal length, decimal depth, decimal maxDraft,
        Dictionary<string, decimal> dockDistance, List<string> vesselTypes)
    {
        DockId = dockId;
        DockName = dockName;
        Location = location;
        Length = length;
        Depth = depth;
        MaxDraft = maxDraft;
        DockDistance = dockDistance;
        VesselTypes = vesselTypes;
        
    }
    
    /// <summary>
    /// Convert single domain object to DTO
    /// </summary>
    public static DockDTO ToDTO(Dock? dock)
    {
        if (dock == null) throw new ArgumentNullException(nameof(dock));
        
        List<string> vesselTypes = new List<string>();
        foreach (var vesselType in dock.VesselTypes)
        {
            vesselTypes.Add(vesselType.GetVesselTypeName().Value);
        }

        DockDTO dockDto = new DockDTO(
            dock.GetDockId().Value, 
            dock.GetDockName().Value,
            dock.GetLocation().Value,
            dock.GetLength().Value,
            dock.GetDepth().Value,
            dock.GetMaxDraft().Value,
            dock.GetDockDistance().Value,
            vesselTypes);

        return dockDto;
    }

    /// <summary>
    /// Convert list of domain objects to list of DTOs
    /// </summary>
    public static IEnumerable<DockDTO> ToDTO(IEnumerable<Dock> docks)
    {
        List<DockDTO> docksDto = new List<DockDTO>();

        foreach (Dock dock in docks)
        {
            DockDTO dockDto = ToDTO(dock);

            docksDto.Add(dockDto);
        }

        return docksDto;
    }
    
    /// <summary>
    /// Create new domain object from DTO values
    /// </summary>
    /// <param name="dockDto">The DockDTO to convert</param>
    /// <param name="vesselTypes">Optional list of VesselType entities to associate with the Dock</param>
    /// <returns>A new Dock domain entity</returns>
    public static Dock ToDomain(DockDTO dockDto, IEnumerable<VesselType>? vesselTypes = null)
    {
        if (dockDto == null) throw new ArgumentNullException(nameof(dockDto));

        DockId dockId = Domain.Model.Dock.ValueObjects.DockId.Create(dockDto.DockId);
        DockName dockName = Domain.Model.Dock.ValueObjects.DockName.Create(dockDto.DockName);
        Location location = Domain.Model.Shared.Location.Create(dockDto.Location);
        Length length = Domain.Model.Dock.ValueObjects.Length.Create(dockDto.Length);
        Depth depth = Domain.Model.Dock.ValueObjects.Depth.Create(dockDto.Depth);
        MaxDraft maxDraft = Domain.Model.Dock.ValueObjects.MaxDraft.Create(dockDto.MaxDraft);
        DockDistance dockDistance = Domain.Model.Shared.DockDistance.Create(dockDto.DockDistance);

        var vesselTypesList = vesselTypes?.ToList() ?? new List<VesselType>();

        Dock dock = new Dock(dockId, dockName, location, length, depth, maxDraft, dockDistance, vesselTypesList);

        return dock;
    }
    
    /// <summary>
    /// Update existing domain object with DTO values
    /// </summary>
    /// <param name="dock">The existing Dock entity to update</param>
    /// <param name="dockDto">The DockDTO containing updated values</param>
    /// <param name="vesselTypes">Optional list of VesselType entities to associate with the Dock</param>
    /// <returns>The updated Dock entity</returns>
    public static Dock UpdateToDomain(Dock dock, DockDTO dockDto, IEnumerable<VesselType>? vesselTypes = null)
    {
        if (dock == null) throw new ArgumentNullException(nameof(dock));
        if (dockDto == null) throw new ArgumentNullException(nameof(dockDto));

        dock.UpdateDockName(Domain.Model.Dock.ValueObjects.DockName.Create(dockDto.DockName));
        dock.UpdateLocation(Domain.Model.Shared.Location.Create(dockDto.Location));
        dock.UpdateLength(Domain.Model.Dock.ValueObjects.Length.Create(dockDto.Length));
        dock.UpdateDepth(Domain.Model.Dock.ValueObjects.Depth.Create(dockDto.Depth));
        dock.UpdateMaxDraft(Domain.Model.Dock.ValueObjects.MaxDraft.Create(dockDto.MaxDraft));
        dock.UpdateDockDistance(Domain.Model.Shared.DockDistance.Create(dockDto.DockDistance));

        var vesselTypesList = vesselTypes?.ToList() ?? new List<VesselType>();
        dock.UpdateVesselTypes(vesselTypesList);

        return dock;

    }
}