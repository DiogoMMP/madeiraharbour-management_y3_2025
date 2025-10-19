using Domain.Model.Dock.Entities;
using Domain.Model.Dock.ValueObjects;
using Domain.Model.Shared;
using Domain.Model.VesselType.Entities;

namespace Domain.Factories;

/// <summary>
/// Interface for Dock Factory
/// </summary>
public interface IDockFactory
{
    /// <summary>
    /// Factory method to create a new Dock instance.
    /// </summary>
    /// <param name="dockId"> Dock ID </param>
    /// <param name="dockName"> Dock Name </param>
    /// <param name="location"> Dock Location </param>
    /// <param name="length"> Dock Length </param>
    /// <param name="depth"> Dock Depth </param>
    /// <param name="maxDraft"> Dock Max Draft </param>
    /// <param name="dockDistance"> Dock Distance </param>
    /// <param name="vesselTypes"> Dock Vessel Types </param>
    /// <returns> New Dock </returns>
    public Dock NewDock(
        DockId dockId,
        DockName dockName,
        Location location,
        Length length,
        Depth depth,
        MaxDraft maxDraft,
        DockDistance dockDistance,
        List<VesselType> vesselTypes
        );
}