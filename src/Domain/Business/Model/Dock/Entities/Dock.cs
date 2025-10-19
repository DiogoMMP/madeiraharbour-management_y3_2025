using System.ComponentModel.DataAnnotations;
using Domain.Model.Dock.ValueObjects;
using Domain.Model.Shared;

namespace Domain.Model.Dock.Entities;

/// <summary>
/// Represents a dock entity with various properties and associated vessel types.
/// </summary>
public class Dock
{
    /// <summary>
    /// only for ef core
    /// </summary>
    public long Id { get; set; }

    /// <summary>
    /// ID for the Dock entity.
    /// </summary>
    [Key]
    public DockId DockId { get; private set; } = null!;
    
    /// <summary>
    /// Name of the Dock.
    /// </summary>
    public DockName DockName { get; private set; } = null!;
    
    /// <summary>
    /// Location of the Dock.
    /// </summary>
    public Location Location { get; private set; } = null!;
    
    /// <summary>
    /// Length of the Dock.
    /// </summary>
    public Length Length { get; private set; } = null!;
    
    /// <summary>
    /// Depth of the Dock.
    /// </summary>
    public Depth Depth { get; private set; } = null!;
    
    /// <summary>
    /// Maximum draft allowed at the Dock.
    /// </summary>
    public MaxDraft MaxDraft { get; private set; } = null!;
    
    /// <summary>
    /// Relative distance for this dock to storage areas.
    /// </summary>
    public DockDistance DockDistance { get; private set; } = null!;

    /// <summary>
    /// List of vessel types that can be accommodated at this dock.
    /// </summary>
    private readonly List<VesselType.Entities.VesselType> _vesselTypes;
    public IReadOnlyList<VesselType.Entities.VesselType> VesselTypes => _vesselTypes.AsReadOnly();

    /// <summary>
    /// Protected constructor for Entity Framework Core.
    /// </summary>
    protected Dock()
    {
        _vesselTypes = new List<VesselType.Entities.VesselType>();
    }

    /// <summary>
    /// Constructor to initialize a Dock entity with all required properties.
    /// </summary>
    /// <param name="dockId"> Dock ID </param>
    /// <param name="dockName"> Dock Name </param>
    /// <param name="location"> Dock Location </param>
    /// <param name="length"> Dock Length </param>
    /// <param name="depth"> Dock Depth </param>
    /// <param name="maxDraft"> Dock Max Draft </param>
    /// <param name="dockDistance"> Dock Distance </param>
    /// <param name="vesselTypes">Dock Vessel Types </param>
    public Dock(DockId dockId, DockName dockName, Location location, Length length, Depth depth, MaxDraft maxDraft,
        DockDistance dockDistance, List<VesselType.Entities.VesselType> vesselTypes)
    {
        DockId = dockId;
        DockName = dockName;
        Location = location;
        Length = length;
        Depth = depth;
        MaxDraft = maxDraft;
        DockDistance = dockDistance;
        _vesselTypes = vesselTypes;
    }

    /// <summary>
    /// Get the Dock ID.
    /// </summary>
    /// <returns> The Dock ID </returns>
    public DockId GetDockId() => DockId;
    
    /// <summary>
    /// Get the Dock Name.
    /// </summary>
    /// <returns> The Dock Name </returns>
    public DockName GetDockName() => DockName;
    
    /// <summary>
    /// Get the Dock Location.
    /// </summary>
    /// <returns> Dock Location </returns>
    public Location GetLocation() => Location;
    
    /// <summary>
    /// Get the Dock Length.
    /// </summary>
    /// <returns> The Dock Length </returns>
    public Length GetLength() => Length;
    
    /// <summary>
    /// Get the Dock Depth.
    /// </summary>
    /// <returns> The Dock Depth </returns>
    public Depth GetDepth() => Depth;
    
    /// <summary>
    /// Get the Dock Max Draft.
    /// </summary>
    /// <returns> The Dock Max Draft </returns>
    public MaxDraft GetMaxDraft() => MaxDraft;
    
    /// <summary>
    /// Get the Dock Distance.
    /// </summary>
    /// <returns> The Dock Distance </returns>
    public DockDistance GetDockDistance() => DockDistance;
    
    /// <summary>
    /// Get the list of Vessel Types that can be accommodated at this dock.
    /// </summary>
    /// <returns> The Vessel Types can be accommodated at this dock </returns>
    public IReadOnlyList<VesselType.Entities.VesselType> GetVesselTypes() => VesselTypes;
    
    /// <summary>
    /// Update the Dock Name.
    /// </summary>
    /// <param name="dockName"> New Dock Name </param>
    public void UpdateDockName(DockName dockName)
    {
        DockName = dockName;
    }
    
    /// <summary>
    /// Update the Dock Location.
    /// </summary>
    /// <param name="location"> New Dock Location </param>   
    public void UpdateLocation(Location location)
    {
        Location = location;
    }
    
    /// <summary>
    /// Update the Dock Length.
    /// </summary>
    /// <param name="length"> New Dock Length </param>
    public void UpdateLength(Length length)
    {
        Length = length;
    }
    
    /// <summary>
    /// Update the Dock Depth.
    /// </summary>
    /// <param name="depth"> New Dock Depth </param>
    public void UpdateDepth(Depth depth)
    {
        Depth = depth;
    }
    
    /// <summary>
    /// Update the Dock Max Draft.
    /// </summary>
    /// <param name="maxDraft"> New Dock Max Draft </param>
    public void UpdateMaxDraft(MaxDraft maxDraft)
    {
        MaxDraft = maxDraft;
    }
    
    /// <summary>
    /// Update the Dock Distance.
    /// </summary>
    /// <param name="dockDistance"> New Dock Distance </param>
    public void UpdateDockDistance(DockDistance dockDistance)
    {
        DockDistance = dockDistance;
    }
    
    /// <summary>
    /// Update the list of Vessel Types that can be accommodated at this dock.
    /// </summary>
    /// <param name="vesselTypes"> New Vessel Types can be accommodated at this dock </param>
    public void UpdateVesselTypes(List<VesselType.Entities.VesselType> vesselTypes)
    {
        if (vesselTypes == null || !vesselTypes.Any())
            throw new ArgumentException("Dock must have at least one allowed vessel type.", nameof(vesselTypes));

        
        _vesselTypes.Clear();
        _vesselTypes.AddRange(vesselTypes);
    }
}