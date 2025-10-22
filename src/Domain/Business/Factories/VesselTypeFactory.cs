using Domain.Model.Shared;
using Domain.Model.VesselType;
using Domain.Model.VesselType.Entities;
using Domain.Model.VesselType.ValueObjects;

namespace Domain.Factories;

/// <summary>
/// Factory class for creating VesselType instances.
/// </summary>
public class VesselTypeFactory : IVesselTypeFactory
{
    /// <summary>
    /// Factory method to create a new VesselType instance.
    /// </summary>
    /// <param name="vesselTypeName"> Vessel Type Name </param>
    /// <param name="description"> Vessel Type Description </param>
    /// <param name="capacity"> Vessel Type Capacity </param>
    /// <param name="maxRows"> Vessel Type Max Rows </param>
    /// <param name="maxBays"> Vessel Type Max Bays </param>
    /// <param name="maxTiers"> Vessel Type Max Tiers </param>
    /// <returns> New VesselType </returns>
    public VesselType NewVesselType(VesselTypeName vesselTypeName, Description description, Capacity capacity, Rows maxRows, Bays maxBays, Tiers maxTiers)
    {
        return new VesselType(vesselTypeName, description, capacity, maxRows, maxBays, maxTiers);
    }
}