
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
    


//-----------------------------------------------------------------------------------
        
    //-----------------------------------------------------------------------------------

    public async Task<Vessel?> AddVessel(Vessel vessel)
    {
        VesselModel vesselModel = _vesselMapper.ToDataModel(vessel);
        var vesselEntityEntry = _context.Set<VesselModel>().Add(vesselModel);

        await _context.SaveChangesAsync();

        VesselModel savedModel = vesselEntityEntry.Entity;
        Vessel? saved = _vesselMapper.ToDomain(savedModel);

        return saved;
    }

    public async Task<Vessel?> UpdateVessel(Vessel vessel, List<string> errorMessages)
    { 
        VesselModel vesselModel = _vesselMapper.ToDataModel(vessel);

        // procurar o existente pelo Name (como antes)
        Vessel? existing = await QueriesVesselByName(vesselModel.VesselName);

        if (existing == null)
        {
            errorMessages.Add("Not found");
            return null;
        }

        VesselModel existingVesselModel = _vesselMapper.ToDataModel(existing);

        // aplicar as alterações
        _vesselMapper.UpdateDataModel(existingVesselModel, vesselModel);

        _context.Entry(existingVesselModel).State = EntityState.Modified;
        await _context.SaveChangesAsync();

        return _vesselMapper.ToDomain(existingVesselModel);
    }

}