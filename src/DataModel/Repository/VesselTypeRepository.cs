
namespace DataModel.Repository;

using DataModel.Mapper;
using Domain.Model.VesselType.Entities;
using Domain.Repository;
using Microsoft.EntityFrameworkCore;
using DataModel.Model;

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
    

    //-----------------------------------------------------------------------------------
        
    public async Task<VesselType?> AddVesselType(VesselType vesselType)
    {
        VesselTypeModel vesselTypeModel = _vesselTypeMapper.ToDataModel(vesselType);
        Microsoft.EntityFrameworkCore.ChangeTracking.EntityEntry<VesselTypeModel> qualificationDataModelEntityEntry = _context.Set<VesselTypeModel>().Add(vesselTypeModel);

        await _context.SaveChangesAsync();

        VesselTypeModel vesselTypeModelSaved = qualificationDataModelEntityEntry.Entity;

        VesselType? vesselTypeSaved = _vesselTypeMapper.ToDomain(vesselTypeModelSaved);

        return vesselTypeSaved;
    }
    
    public async Task<VesselType?> UpdateVesselType(VesselType vesselType, List<string> errorMessages)
    { 
            VesselTypeModel vesselTypeModel = _vesselTypeMapper.ToDataModel(vesselType);

            VesselType? updVesselType = await QueriesVesselTypeByName(vesselTypeModel.VesselTypeName);

            if (updVesselType == null)
            {
                errorMessages.Add("Not found");
                return null;
            }

            VesselTypeModel updVesselTypeModel = _vesselTypeMapper.ToDataModel(updVesselType);


            // Apply changes from domain object (which may contain updated QualificationId/Name)
             _vesselTypeMapper.UpdateDataModel(updVesselTypeModel, vesselTypeModel);

            _context.Entry(updVesselTypeModel).State = EntityState.Modified;

            await _context.SaveChangesAsync();

            // Return the persisted entity mapped back to domain
            return _vesselTypeMapper.ToDomain(updVesselTypeModel);
    }
}