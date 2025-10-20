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
    
    public async Task<VesselType?> queriesVesselTypeByName(string vesselTypeName)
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
    
    public async Task<VesselType?> checkVesselTypeExist(VesselType vesselType)
    {
        return await queriesVesselTypeByName(_vesselTypeMapper.ToDataModel(vesselType).VesselTypeName);
    }
    

    //------------------------------------------------------------------------------------
    // Create or Update Vessel  
    public async Task<bool?> createUpdVesselType(VesselType vesselType, VesselType existingVesselType)
    {
        VesselTypeModel vesselTypeModel = _vesselTypeMapper.ToDataModel(vesselType);
        VesselTypeModel existingVesselTypeModel = _vesselTypeMapper.ToDataModel(existingVesselType);

        if (existingVesselTypeModel != null)
        {
            await updateVesselType(existingVesselTypeModel, vesselTypeModel)!;
            return validatePersist(vesselTypeModel);
        }
        await addVesselType(vesselTypeModel)!;
        return validatePersist(vesselTypeModel);
    }
    
        
    public async Task? addVesselType(VesselTypeModel vesselTypeModel)
    {
        _context.Set<VesselTypeModel>().Add(vesselTypeModel);

        await _context.SaveChangesAsync();
    }

    public async Task? updateVesselType(VesselTypeModel updVesselTypeModel, VesselTypeModel vesselTypeModel)
    {
 
            _vesselTypeMapper.UpdateDataModel(updVesselTypeModel, vesselTypeModel);
            _context.Entry(updVesselTypeModel).State = EntityState.Modified;

            await _context.SaveChangesAsync();
    }
    
    public Boolean validatePersist(VesselTypeModel vesselTypeModel)
    {
        return true;
    }
    


}