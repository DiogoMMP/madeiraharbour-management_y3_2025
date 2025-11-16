using Domain.Model.Dock.Entities;
using Domain.Model.ShippingAgent.Entities;
using Domain.Model.Vessel.Entities;
using Domain.Model.VesselType.Entities;

namespace Domain.Factories;

/// <summary>
/// Factory class for creating Qualification instances.
/// </summary>
public class VesselFactory : IVesselFactory
{
    /// <summary>
    /// Creates a new Vessel instance with the provided details.
    /// </summary>
    /// <param name="imo">
    /// International Maritime Organization number as a string.
    /// </param>
    /// <param name="name">
    /// Name of the vessel.
    /// </param>
    /// <param name="size">
    /// Size of the vessel.
    /// </param>
    /// <param name="vesselType">
    /// Type of the vessel.
    /// </param>
    /// <param name="dockId">
    /// Dock assigned to the vessel.
    /// </param>
    /// <param name="shippingAgent"></param>
    /// <returns>
    /// A new Vessel instance.
    /// </returns>
    public Vessel NewVessel(string imo, string name, int size, VesselType vesselType, Dock? dockId, ShippingAgent shippingAgent)
    {
        return new Vessel(imo, name, size, vesselType, dockId, shippingAgent);
    }


}