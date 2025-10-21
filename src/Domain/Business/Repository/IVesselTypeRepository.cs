using Domain.Model.VesselType.Entities;

namespace Domain.Repository;


public interface IVesselTypeRepository : IGenericRepository<VesselType>
{

    Task<IEnumerable<VesselType>> GetVesselTypesAsync();
    Task<VesselType?> QueriesVesselTypeByName(string vesselTypeName);
    Task<VesselType?> QueriesVesselTypeByDesc(string? vesselTypeDesc);
    Task<VesselType?> CheckVesselTypeExist(VesselType vesselType);
    Task<VesselType?> AddVesselType(VesselType vesselType);
    Task<VesselType?> UpdateVesselType(VesselType vesselType, List<string> errorMessages);

}