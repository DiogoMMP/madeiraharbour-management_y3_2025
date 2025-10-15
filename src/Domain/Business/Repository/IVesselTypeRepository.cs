using Domain.Model.Dock.ValueObjects;
using Domain.Model.Shared;
using Domain.Model.VesselType.Entities;

namespace Domain.Repository;

public interface IVesselTypeRepository : IGenericRepository<VesselType>
{
    Task<IEnumerable<VesselType>> GetVesselTypesAsync();
    
    Task<VesselType> GetVesselTypeByNameAsync(Name name);

    Task<VesselType> Register(VesselType vesselType);

    Task<VesselType?> Update(Name currentVesselTypeName, VesselType vesselType, List<string> errorMessages);
    
    Task<bool> VesselTypeExistsName(Name name);
    
}