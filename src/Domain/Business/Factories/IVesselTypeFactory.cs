using Domain.Model.Shared;
using Domain.Model.VesselType;
using Domain.Model.VesselType.Entities;
using Domain.Model.VesselType.ValueObjects;


namespace Domain.Factories;

public interface IVesselTypeFactory
{ 
    VesselType NewVesselType (VesselTypeName vesselTypeName, Description description, Capacity capacity, Rows maxRows, Bays maxBays, Tiers maxTiers);
}