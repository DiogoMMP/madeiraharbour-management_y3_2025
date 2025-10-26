namespace Domain.Model.Vessel.Entities;

using VesselType.Entities;
using System.ComponentModel.DataAnnotations;
using ValueObjects;
using Shared;
using Dock.Entities;


/// <summary>
/// Represents a Vessel entity with properties for IMO, VesselName, Size, VesselType, and Dock.
/// Contains methods to access and update vessel details.
/// </summary>
public class Vessel
{
    /// <summary>
    /// For persistence only, the database-generated ID.
    /// </summary>
    public long Id { get; set; }

    /// <summary>
    /// International Maritime Organization number.
    /// </summary>
    [Key] 
    public IMO IMO{ get; private set; } = null!;

    /// <summary>
    /// Name of the vessel.
    /// </summary>
    public VesselName VesselName{ get; private set; } = null!;

    /// <summary>
    /// Size of the vessel.
    /// </summary>
    public Size Size{ get; private set; } = null!;

    /// <summary>
    /// Type of the vessel.
    /// </summary>
    public VesselType VesselType{ get; private set; } = null!;

    /// <summary>
    /// Dock assigned to the vessel.
    /// </summary>
    public Dock Dock{ get; private set; } = null!;
    
    public ShippingAgent.Entities.ShippingAgent ShippingAgent { get; private set; } = null!;

    /// <summary>
    /// Empty constructor for ORM tools.
    /// </summary>
    private Vessel() { }

    /// <summary>
    /// Constructs a Vessel with the specified details.
    /// </summary>
    /// <param name="imo">IMO number as string.</param>
    /// <param name="vesselName">Name of the vessel.</param>
    /// <param name="size">Size of the vessel.</param>
    /// <param name="vesselType">VesselType object.</param>
    /// <param name="dock">Dock object.</param>
    /// <param name="shippingAgent"></param>
    public Vessel(string imo, string vesselName, int size, VesselType vesselType, Dock dock, ShippingAgent.Entities.ShippingAgent shippingAgent)
    {
        IMO = new IMO(imo);
        VesselName = new VesselName(vesselName);
        Size = new Size(size);
        VesselType = new VesselType(vesselType.VesselTypeName, vesselType.Description, vesselType.Capacity, vesselType.MaxRows, vesselType.MaxBays, vesselType.MaxTiers);
        Dock = new Dock(dock.DockId, dock.DockName, dock.Location, dock.Length, dock.Depth, dock.MaxDraft, (dock.VesselTypes as List<VesselType>)!);
        ShippingAgent = shippingAgent;
    }

    /// <summary>
    /// Gets the vessel's IMO number.
    /// </summary>
    /// <returns>The IMO object.</returns>
    public IMO GetVesselImo() => IMO;

    /// <summary>
    /// Gets the vessel's name.
    /// </summary>
    /// <returns>The VesselName object.</returns>
    public VesselName GetVesselName() => VesselName;

    /// <summary>
    /// Gets the vessel's size.
    /// </summary>
    /// <returns>The Size object.</returns>
    public Size GetVesselSize() => Size;

    /// <summary>
    /// Gets the vessel's dock.
    /// </summary>
    /// <returns>The Dock object.</returns>
    public Dock GetVesselDock() => Dock;

    /// <summary>
    /// Gets the vessel's type.
    /// </summary>
    /// <returns>The VesselType object.</returns>
    public VesselType GetVesselType() => VesselType;

    /// <summary>
    /// Updates the vessel's name.
    /// </summary>
    /// <param name="vesselName">The new VesselName object.</param>
    public void UpdateVesselName(VesselName vesselName) => VesselName = vesselName;

    /// <summary>
    /// Updates the vessel's size.
    /// </summary>
    /// <param name="size">The new Size object.</param>
    public void UpdateVesselSize(Size size) => Size = size;

    /// <summary>
    /// Updates the vessel's IMO number.
    /// </summary>
    /// <param name="imo">The new IMO object.</param>
    public void UpdateVesselImo(IMO imo) => IMO = imo;

    /// <summary>
    /// Updates the vessel's type.
    /// </summary>
    /// <param name="vesselType">The new VesselType object.</param>
    public void UpdateVesselType(VesselType vesselType) => VesselType = vesselType;

    /// <summary>
    /// Updates the vessel's dock.
    /// </summary>
    /// <param name="dock">The new Dock object.</param>
    public void UpdateVesselDock(Dock dock) => Dock = dock;
    
    public void UpdateVesselOwner(ShippingAgent.Entities.ShippingAgent vesselShippingAgent) => ShippingAgent = vesselShippingAgent;
}