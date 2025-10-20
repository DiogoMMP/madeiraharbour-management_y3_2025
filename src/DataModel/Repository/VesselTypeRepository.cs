using Domain.Model.Shared;

namespace DataModel.Repository;


using DataModel.Mapper;
using Domain.Model.VesselType.Entities;
using Domain.Repository;
using Microsoft.EntityFrameworkCore;
using DataModel.Model;
using DataModel.DTO;

/// <summary>
/// Repository for managing Qualification entities.
/// </summary>
public class VesselTypeRepository : GenericRepository<VesselType>, IVesselTypeRepository
{

    private readonly VesselTypeMapper _vesselTypeMapper;

    public VesselTypeRepository(DbContext context, VesselTypeMapper mapper) : base(context)
    {
        _vesselTypeMapper = mapper;
    }
    
    
    public async Task<IEnumerable<VesselType>> GetVesselTypesAsync()
    {
        IEnumerable<VesselTypeModel?> vesselTypeModel = await _context.Set<VesselTypeModel>().ToListAsync();

        return _vesselTypeMapper.ToDomainList(vesselTypeModel);
    }
    
    
    public async Task<VesselType?> QueriesVesselTypeByName(string? vesselTypeName)
    {
        try
        {
            VesselTypeModel? vesselTypeModel = await _context.Set<VesselTypeModel>()
                .FirstOrDefaultAsync(c => c.VesselTypeName == vesselTypeName);

            if (vesselTypeModel == null)
                return null;

            return _vesselTypeMapper.ToDomain(vesselTypeModel);
        }
        catch
        {
            return null;
        }
    }
    
    
    public async Task<VesselType?> QueriesVesselTypeByDesc(string? vesselTypeDesc)
    {
        try
        {
            VesselTypeModel? vesselTypeModel = await _context.Set<VesselTypeModel>()
                .FirstOrDefaultAsync(c => c.Description == vesselTypeDesc);

            if (vesselTypeModel == null)
                return null;

            return _vesselTypeMapper.ToDomain(vesselTypeModel);
        }
        catch
        {
            return null;
        }
    }
    
    public async Task<VesselType?> CheckVesselTypeExist(VesselType vesselType)
    {
        
        return await QueriesVesselTypeByName(_vesselTypeMapper.ToDataModel(vesselType).VesselTypeName);
    }
    

    //------------------------------------------------------------------------------------
    // Create or Update Vessel  
    public async Task<bool?> CreateUpdVesselType(VesselType vesselType, VesselType? existingVesselType)
    {
        VesselTypeModel vesselTypeModel = _vesselTypeMapper.ToDataModel(vesselType);
        VesselTypeModel? existingVesselTypeModel = _vesselTypeMapper.ToDataModelNull(existingVesselType);

        if (existingVesselTypeModel == null)
        {
            await AddVesselType(vesselTypeModel)!;
            return ValidatePersist(vesselTypeModel);
        }
     
        await UpdateVesselType(existingVesselTypeModel, vesselTypeModel)!; 
        return ValidatePersist(vesselTypeModel);
    }
    
        
    public async Task? AddVesselType(VesselTypeModel vesselTypeModel)
    {
        _context.Set<VesselTypeModel>().Add(vesselTypeModel);

        await _context.SaveChangesAsync();
    }

    public async Task? UpdateVesselType(VesselTypeModel updVesselTypeModel, VesselTypeModel vesselTypeModel)
    {
 
            await _vesselTypeMapper.UpdateDataModel(updVesselTypeModel, vesselTypeModel);
            _context.Entry(updVesselTypeModel).State = EntityState.Modified;

            await _context.SaveChangesAsync();
    }
    
    public Boolean ValidatePersist(VesselTypeModel? vesselTypeModel)
    {
        return true;
    }
    


}