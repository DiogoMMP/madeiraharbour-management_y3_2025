using Domain.Model.Shared;
using Domain.Model.VesselType.Entities;

namespace Domain.Factories;

public interface IVesselTypeFactory
{ 
    VesselType NewVesselType (Name vesselTypeName, Description description, Capacity capacity, Rows maxRows, Bays maxBays, Tiers maxTiers);
}