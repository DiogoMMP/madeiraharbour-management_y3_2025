
namespace DataModel.Repository;

using DataModel.Mapper;
using Domain.Model.Vessel.Entities;
using Domain.Repository;
using Microsoft.EntityFrameworkCore;
using DataModel.Model;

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
    
    public async Task<IEnumerable<Vessel>> GetAllVtList()
    {
        IEnumerable<VesselModel?> vesselModel = await _context.Set<VesselModel>().ToListAsync();

        return _vesselMapper.ToDomainList(vesselModel);
    }
    
    public async Task<Vessel?> QueriesVesselByImo(string imo)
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

    public async Task<Vessel?> QueriesVesselByName(string vesselName)
    {
        try
        {
            VesselModel? vesselModel = await _context.Set<VesselModel>()
                .FirstOrDefaultAsync(c => c.VesselName == vesselName);

            if (vesselModel == null)
                return null;

            return _vesselMapper.ToDomain(vesselModel);
        }
        catch
        {
            return null;
        }
    }
    
    public async Task<Vessel?> QueriesVesselByOp(string vesselOperator)
    {
        try
        {
            VesselModel? vesselModel = await _context.Set<VesselModel>()
                .FirstOrDefaultAsync(c => c.IMO == vesselOperator);

            if (vesselModel == null)
                return null;

            return _vesselMapper.ToDomain(vesselModel);
        }
        catch
        {
            return null;
        }
    }


    public async Task<Vessel?> CheckVesselExist(Vessel vessel)
    {
        return await QueriesVesselByImo(_vesselMapper.ToDataModel(vessel).IMO);
    }
    


    //------------------------------------------------------------------------------------
    // Create or Update Vessel  
    public async Task<bool?> CreateUpdVessel(Vessel vessel, Vessel? existingVessel)
    {
        VesselModel vesselModel = _vesselMapper.ToDataModel(vessel);
        VesselModel? existingVesselModel = _vesselMapper.ToDataModelNull(existingVessel);

        if (existingVesselModel != null)
        {
            await UpdateVessel(existingVesselModel, vesselModel)!;
            return ValidatePersist(vesselModel);
        }
        await AddVessel(vesselModel)!;
        return ValidatePersist(vesselModel);
    }
    
        
    public async Task? AddVessel(VesselModel vesselModel)
    {
        _context.Set<VesselModel>().Add(vesselModel);

        await _context.SaveChangesAsync();
    }

    public async Task? UpdateVessel(VesselModel updVesselModel, VesselModel vesselModel)
    {
 
            _vesselMapper.UpdateDataModel(updVesselModel, vesselModel);
            _context.Entry(updVesselModel).State = EntityState.Modified;

            await _context.SaveChangesAsync();
    }
    
    public Boolean ValidatePersist(VesselModel vesselModel)
    {
        return true;
    }
    


}