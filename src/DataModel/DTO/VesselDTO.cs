using Domain.Model.Qualification.Entities;
using Domain.Model.Vessel.Entities;

namespace DataModel.DTO;

/// <summary>
/// Data Transfer Object (DTO) representing a Vessel entity.
/// Used to transfer vessel data between layers of the application.
/// </summary>
public class VesselDto
{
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
    public int Size { get; set; } = 0!;

    /// <summary>
    /// Name of the vessel type.
    /// </summary>
    public string VesselTypeName { get; set; } = null!;

    /// <summary>
    /// Identifier of the dock where the vessel is located.
    /// </summary>
    public string DockId { get; set; }  = null!;
    
    public string ShippingAgentId { get; set; } = null!;

    
    // Parameterless constructor for model binding
    public VesselDto() { }
    /// <summary>
    /// Constructor to initialize all properties of the VesselDto.
    /// </summary>
    /// <param name="imo">The IMO number of the vessel.</param>
    /// <param name="vesselName">The name of the vessel.</param>
    /// <param name="size">The size of the vessel.</param>
    /// <param name="vesselTypeName">The name of the vessel type.</param>
    /// <param name="dockId">The ID of the dock.</param>
    /// <param name="shippingAgentId"></param>
    public VesselDto(string imo, string vesselName, int size, string vesselTypeName, string dockId, string shippingAgentId)
    {
        IMO = imo;
        VesselName = vesselName;
        Size = size;
        VesselTypeName = vesselTypeName;
        DockId = dockId;
        ShippingAgentId = shippingAgentId;
    }
}