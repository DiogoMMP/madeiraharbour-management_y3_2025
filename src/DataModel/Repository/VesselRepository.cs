using Domain.Model.Dock.Entities;
using Domain.Model.Dock.ValueObjects;
using Domain.Model.VesselType.Entities;

namespace DataModel.Repository;

using DataModel.Mapper;
using Domain.Model.Vessel.Entities;
using Domain.Repository;
using Microsoft.EntityFrameworkCore;
using DataModel.Model;

/// <summary>
/// Repository for managing Vessel entities.
/// Provides methods for CRUD operations and queries related to vessels and associated types/docks.
/// </summary>
public class VesselRepository : GenericRepository<Vessel>, IVesselRepository
{
    private readonly VesselMapper _vesselMapper;
    private readonly VesselTypeMapper _vesselTypeMapper;
    private readonly DockMapper _dockMapper;

    /// <summary>
    /// Initializes a new instance of the VesselRepository with given context and mappers.
    /// </summary>
    /// <param name="context">The EF Core database context.</param>
    /// <param name="mapper">Mapper for Vessel domain and data model.</param>
    /// <param name="vesselTypeMapper">Mapper for VesselType domain and data model.</param>
    /// <param name="dockMapper">Mapper for Dock domain and data model.</param>
    public VesselRepository(DbContext context, VesselMapper mapper, VesselTypeMapper vesselTypeMapper, DockMapper dockMapper) : base(context)
    {
        _vesselMapper = mapper;
        _vesselTypeMapper = vesselTypeMapper;
        _dockMapper = dockMapper;
    }

    /// <summary>
    /// Retrieves all vessels from the database.
    /// </summary>
    /// <returns>A collection of Vessel domain objects.</returns>
    public async Task<List<Vessel>> GetAllVtList()
    {
        try
        {
            IEnumerable<VesselModel?> vesselModel = await _context
                .Set<VesselModel>()
                .Include(v => v.VesselType)
                .Include(v => v.Dock)
                .ToListAsync();
            return _vesselMapper.ToDomainList(vesselModel);
        }
        catch (Exception ex)
        {
            Console.WriteLine("ERRO Repository: " + ex.Message);
            throw;        }
    }

    /// <summary>
    /// Queries a vessel by its IMO number.
    /// </summary>
    /// <param name="imo">The IMO number of the vessel.</param>
    /// <returns>The corresponding Vessel if found; otherwise null.</returns>
    public async Task<Vessel?> QueriesVesselByImo(string imo)
    {
        try
        {
            VesselModel? vesselModel = await _context.Set<VesselModel>()
                .FirstOrDefaultAsync(c => c.IMO == imo);
            return vesselModel == null ? null : _vesselMapper.ToDomain(vesselModel);
        }
        catch
        {
            return null;
        }
    }

    /// <summary>
    /// Queries a vessel by its name.
    /// </summary>
    /// <param name="vesselName">The name of the vessel.</param>
    /// <returns>The corresponding Vessel if found; otherwise null.</returns>
    public async Task<Vessel?> QueriesVesselByName(string vesselName)
    {
        try
        {
            VesselModel? vesselModel = await _context.Set<VesselModel>()
                .FirstOrDefaultAsync(c => c.VesselName == vesselName);
            return vesselModel == null ? null : _vesselMapper.ToDomain(vesselModel);
        }
        catch
        {
            return null;
        }
    }

    /// <summary>
    /// Queries a vessel by its operator.
    /// </summary>
    /// <param name="vesselOperator">The operator of the vessel.</param>
    /// <returns>The corresponding Vessel if found; otherwise null.</returns>
    public async Task<Vessel?> QueriesVesselByOp(string vesselOperator)
    {
        try
        {
            VesselModel? vesselModel = await _context.Set<VesselModel>()
                .FirstOrDefaultAsync(c => c.IMO == vesselOperator);
            return vesselModel == null ? null : _vesselMapper.ToDomain(vesselModel);
        }
        catch
        {
            return null;
        }
    }

    /// <summary>
    /// Queries a vessel type by name.
    /// </summary>
    /// <param name="vesselTypeName">The name of the vessel type.</param>
    /// <returns>The corresponding VesselType if found; otherwise null.</returns>
    public async Task<VesselType?> QueriesVesselTypeByName(string? vesselTypeName)
    {
        try
        {
            VesselTypeModel? vesselTypeModel = await _context.Set<VesselTypeModel>()
                .FirstOrDefaultAsync(c => c.VesselTypeName == vesselTypeName);
            return vesselTypeModel == null ? null : _vesselTypeMapper.ToDomain(vesselTypeModel);
        }
        catch
        {
            return null;
        }
    }

    /// <summary>
    /// Returns all vessels that have the specified VesselType.
    /// </summary>
    /// <param name="vesselTypeName">The name of the VesselType.</param>
    /// <returns>List of Vessel domain objects matching the specified type.</returns>
    /// <summary>
    /// Retrieves all vessels that have the specified VesselType.
    /// </summary>
    /// <returns>A list of Vessel domain objects.</returns>
    public async Task<IEnumerable<Vessel?>> QueriesVesselsByType(string vesselTypeName)
    {
        // Query the Vessels table including the VesselType navigation property
        var vessels = await _context.Set<VesselModel>()
            .Include(v => v.VesselType) // Include the VesselType relationship
            .ToListAsync(); // Execute the query

        // Map data models to domain objects and return
        return _vesselMapper.ToDomainList(vessels);
    }

    /// <summary>
    /// Queries a dock by its ID.
    /// </summary>
    /// <param name="id">The DockId object representing the dock.</param>
    /// <returns>The corresponding Dock if found; otherwise null.</returns>
    public async Task<Dock?> QueriesDockById(DockId id)
    {
        var dockDataModel = await _context.Set<DockDataModel>()
            .Include(d => d.VesselTypes)
            .FirstOrDefaultAsync(d => d.DockId == id.Value);
        return dockDataModel == null ? null : _dockMapper.ToDomain(dockDataModel);
    }

    /// <summary>
    /// Adds a new vessel to the database.
    /// </summary>
    /// <param name="vessel">The vessel domain object to add.</param>
    /// <returns>The persisted Vessel domain object.</returns>
    public async Task<Vessel?> AddVessel(Vessel vessel)
    {        
        VesselModel vesselModel = _vesselMapper.ToDataModel(vessel);
        
        Microsoft.EntityFrameworkCore.ChangeTracking.EntityEntry<VesselModel> vesselModelEntityEntry = _context.Set<VesselModel>().Add(vesselModel);

        await _context.SaveChangesAsync();

        VesselModel vesselModelSaved = vesselModelEntityEntry.Entity;

        Vessel? vesselSaved = _vesselMapper.ToDomain(vesselModelSaved);
        return vesselSaved;
    }

    /// <summary>
    /// Updates an existing vessel in the database.
    /// </summary>
    /// <param name="vessel">The vessel domain object with updated data.</param>
    /// <param name="existing">The existing vessel to update.</param>
    /// <param name="errorMessages">List to collect error messages during update.</param>
    /// <returns>The updated Vessel if successful; otherwise null.</returns>
    public async Task<Vessel?> UpdateVessel(Vessel vessel, Vessel? existing, List<string> errorMessages)
    { 
        if (existing == null)
        {
            errorMessages.Add("Not found");
            return null;
        }

        VesselModel vesselModel = _vesselMapper.ToDataModel(vessel);
        VesselModel existingVesselModel = _vesselMapper.ToDataModel(existing);
        _vesselMapper.UpdateDataModel(existingVesselModel, vesselModel);
        _context.Entry(existingVesselModel).State = EntityState.Modified;
        await _context.SaveChangesAsync();
        return _vesselMapper.ToDomain(existingVesselModel);
    }
    
    
}