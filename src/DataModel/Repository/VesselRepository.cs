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
    /// <summary>
    /// Mapper for converting between Qualification domain and data models.
    /// </summary>
    private readonly VesselMapper _vesselMapper;

    /// <summary>
    /// Initializes a new instance of the <see cref="QualificationRepository"/> class.
    /// </summary>
    /// <param name="context">
    /// The database context to be used by the repository.
    /// </param>
    /// <param name="mapper">
    /// The mapper for converting between domain and data models.
    /// </param>
    public VesselRepository(DbContext context, VesselMapper mapper) : base(context)
    {
        _vesselMapper = mapper;
    }
    

    /// <summary>
    /// Adds a new qualification to the database.
    /// </summary>
    /// <param name="qualification">
    /// The qualification entity to be added.
    /// </param>
    /// <returns>
    /// A task that represents the asynchronous operation. The task result contains the added <see cref="Qualification"/> entity, or null if the operation failed.
    /// </returns>
    public new async Task<Vessel?> AddVessel(Vessel vessel)
    {
        VesselModel vesselModel = _vesselMapper.ToDataModel(vessel);

        Microsoft.EntityFrameworkCore.ChangeTracking.EntityEntry<VesselModel> vesselDataModelEntityEntry = _context.Set<VesselModel>().Add(vesselModel);

        await _context.SaveChangesAsync();

        VesselModel vesselModelSaved = vesselDataModelEntityEntry.Entity;

        Vessel? vesselSaved = _vesselMapper.ToDomain(vesselModelSaved);

        return vesselSaved;
    }

    /// <summary>
    /// Retrieves a qualification by its QualificationId.
    /// </summary>
    /// <param name="qualificationId">
    /// The QualificationId of the qualification to retrieve.
    /// </param>
    /// <returns>
    /// A task that represents the asynchronous operation. The task result contains the <see cref="Qualification"/> entity if found; otherwise, null.
    /// </returns>
    public async Task<Vessel?> queriesVesselByIMO(string imo) {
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

    public async Task<bool?> createUpdVessel(Vessel vessel)
    {
        VesselModel vesselModel = _vesselMapper.ToDataModel(vessel);
        if (checkVesselExist(vesselModel))
        {
            Vessel? UpdVessel = await queriesVesselByIMO(vesselModel.IMO);
            Update(_vesselMapper.ToDataModel(UpdVessel) , vesselModel);
            return validatePersist(vesselModel);
        }
        AddVessel(vessel);
        return validatePersist(vesselModel);
    }

    public Boolean checkVesselExist(VesselModel vesselModel)
    {
        return true;
    }

    public Boolean validatePersist(VesselModel vesselModel)
    {
        return true;
    }

    
    /// <summary>
    /// Updates an existing qualification.
    /// </summary>
    /// <param name="currentQualificationId">
    /// The current QualificationId of the qualification to be updated.
    /// </param>
    /// <param name="qualification">
    /// The qualification entity containing updated information.
    /// </param>
    /// <param name="errorMessages">
    /// A list to collect error messages during the update process.
    /// </param>
    /// <returns>
    /// A task that represents the asynchronous operation. The task result contains the updated <see cref="Qualification"/> entity if the update was successful; otherwise, null.
    /// </returns>
    public async Task<Vessel?> Update(VesselModel updVessel, VesselModel vesselModel)
    {
        try
        {
            _context.Entry(vesselModel).State = EntityState.Modified;

            await _context.SaveChangesAsync();

            // Return the persisted entity mapped back to domain
            return _vesselMapper.ToDomain(vesselModel);
        }
        catch (DbUpdateConcurrencyException)
        {
           
                return null;
        }
    }
    
    /// <summary>
    /// Checks if a qualification exists by its QualificationId.
    /// </summary>
    /// <param name="id">
    /// The QualificationId of the qualification to check.
    /// </param>
    /// <returns>
    /// A task that represents the asynchronous operation. The task result contains true if a qualification with the specified QualificationId exists; otherwise, false.
    /// </returns>
    public async Task<bool> VesselExistsImo(string id)
    {
        return await _context.Set<VesselModel>().AnyAsync(e => e.IMO == id);
    }

}