using Domain.Model.Vessel.ValueObjects;

namespace DataModel.Repository;


using DataModel.Mapper;
using Domain.Model.Vessel.Entities;
using Domain.Repository;
using Microsoft.EntityFrameworkCore;
using DataModel.Model;
using DataModel.DTO;

/// <summary>
/// Repository for managing Qualification entities.
/// </summary>
public class VesselRepository : GenericRepository<Vessel>, IVesselRepository
{

    private readonly VesselMapper _vesselMapper;

    public VesselRepository(DbContext context, VesselMapper mapper) : base(context)
    {
        _vesselMapper = mapper;
    }
    
    public async Task<Vessel?> queriesVesselByIMO(string imo)
    {
        try
        {
            VesselModel? vesselModel = await _context.Set<VesselModel>()
                .FirstOrDefaultAsync(c => c.IMO == imo);

            if (vesselModel == null)
                return null;

            return _vesselMapper.ToDomain(vesselModel);
        }
        catch
        {
            return null;
        }
    }



    public async Task<Vessel?> checkVesselExist(Vessel vessel)
    {
        return await queriesVesselByIMO(_vesselMapper.ToDataModel(vessel).IMO);
    }
    


    //------------------------------------------------------------------------------------
    // Create or Update Vessel  
    public async Task<bool?> createUpdVessel(Vessel vessel, Vessel existingVessel)
    {
        VesselModel vesselModel = _vesselMapper.ToDataModel(vessel);
        VesselModel existingVesselModel = _vesselMapper.ToDataModel(existingVessel);

        if (existingVesselModel != null)
        {
            await updateVessel(existingVesselModel, vesselModel)!;
            return validatePersist(vesselModel);
        }
        await addVessel(vesselModel)!;
        return validatePersist(vesselModel);
    }
    
        
    public async Task? addVessel(VesselModel vesselModel)
    {
        _context.Set<VesselModel>().Add(vesselModel);

        await _context.SaveChangesAsync();
    }

    public async Task? updateVessel(VesselModel updVesselModel, VesselModel vesselModel)
    {
 
            _vesselMapper.UpdateDataModel(updVesselModel, vesselModel);
            _context.Entry(updVesselModel).State = EntityState.Modified;

            await _context.SaveChangesAsync();
    }
    
    public Boolean validatePersist(VesselModel vesselModel)
    {
        return true;
    }
    


}