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
    
    public async Task<Vessel?> getVesselByImo(string imo) {
        return _vesselMapper.ToDomain(await queriesVesselByIMO(imo));
    }

    public async Task<VesselModel?> queriesVesselByIMO(string imo)
    {
        try
        {
            VesselModel? vesselModel = await _context.Set<VesselModel>()
                .FirstOrDefaultAsync(c => c.IMO == imo);

            if (vesselModel == null)
                return null;

            return vesselModel;
        }
        catch
        {
            return null;
        }
    }
    
    public async Task<bool?> createUpdVessel(Vessel vessel)
    {
        VesselModel vesselModel = _vesselMapper.ToDataModel(vessel);
        if (await checkVesselExist(vesselModel.IMO))
        {
            VesselModel? UpdVessel = await queriesVesselByIMO(vesselModel.IMO);
            updateVessel(UpdVessel, vesselModel);
            return validatePersist(vesselModel);
        }
        addVessel(vesselModel);
        return validatePersist(vesselModel);
    }
    
        public async Task<bool> checkVesselExist(string id)
        {
            return await _context.Set<VesselModel>().AnyAsync(e => e.IMO == id);
        }
        
    public async Task<VesselModel?> addVessel(VesselModel vesselModel)
    {
        Microsoft.EntityFrameworkCore.ChangeTracking.EntityEntry<VesselModel> vesselDataModelEntityEntry = _context.Set<VesselModel>().Add(vesselModel);

        await _context.SaveChangesAsync();

        return vesselDataModelEntityEntry.Entity;
    }

    public async Task<VesselModel?> updateVessel(VesselModel updVesselModel, VesselModel vesselModel)
    {
        try
        {
            _vesselMapper.UpdateDataModel(updVesselModel, vesselModel);
            _context.Entry(updVesselModel).State = EntityState.Modified;

            await _context.SaveChangesAsync();
            
            return updVesselModel;
        }
        catch (DbUpdateConcurrencyException)
        {
            return null;
        }
    }
    
    public Boolean validatePersist(VesselModel vesselModel)
    {
        return true;
    }
    


}