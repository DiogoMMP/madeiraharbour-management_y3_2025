using Domain.Model.VesselType.Entities;

namespace Domain.Repository;


public interface IVesselTypeRepository : IGenericRepository<VesselType>
{
    
    new Task<VesselType?> queriesVesselTypeByName(string vesselTypeName);
    new Task<VesselType?> checkVesselTypeExist(VesselType vesselType);
    new Task<bool?> createUpdVesselType(VesselType vesselType, VesselType existingVesselType);
  
}