using Domain.Model.VesselType.Entities;

namespace Domain.Repository;


public interface IVesselTypeRepository : IGenericRepository<VesselType>
{
    
    Task<VesselType?> QueriesVesselTypeByName(string vesselTypeName);
    Task<VesselType?> CheckVesselTypeExist(VesselType vesselType);
    Task<bool?> CreateUpdVesselType(VesselType vesselType, VesselType existingVesselType);
    Task<IEnumerable<VesselType>> GetVesselTypesAsync();

  
}