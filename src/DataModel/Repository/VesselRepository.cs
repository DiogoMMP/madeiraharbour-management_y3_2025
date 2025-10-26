using Domain.Model.Dock.Entities;
using Domain.Model.Dock.ValueObjects;
using Domain.Model.ShippingAgent.ValueObjects;
using Domain.Model.Vessel.ValueObjects;
using Domain.Model.VesselType.Entities;
using Domain.Model.VesselType.ValueObjects;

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
            var vesselModel = await _context.Set<VesselModel>()
                .Include(v => v.VesselType)
                .Include(v => v.Dock)
                .Include(v => v.ShippingAgent)
                .ToListAsync();
            if (vesselModel.Count == 0)
            {
                throw new InvalidOperationException("No vessels found in the database.");
            }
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
    public async Task<Vessel?> QueriesVesselByImo(IMO imo)
    {
            VesselModel? vesselModel = await _context.Set<VesselModel>()
                .Include(v => v.VesselType)
                .Include(v => v.Dock)
                .Include(v => v.ShippingAgent)
                .FirstOrDefaultAsync(c => c.IMO == imo.Value);
            if (vesselModel == null)
                return null;

            return _vesselMapper.ToDomain(vesselModel);
            
    }

    /// <summary>
    /// Queries a vessel by its name.
    /// </summary>
    /// <param name="vesselName">The name of the vessel.</param>
    /// <returns>The corresponding Vessel if found; otherwise null.</returns>
    public async Task<Vessel?> QueriesVesselByName(VesselName vesselName)
    {
            VesselModel? vesselModel = await _context.Set<VesselModel>()
                .Include(v => v.VesselType)
                .Include(v => v.Dock)
                .Include(v => v.ShippingAgent)
                .FirstOrDefaultAsync(c => c.VesselName == vesselName.Value);
            if (vesselModel == null)
                return null;
            return _vesselMapper.ToDomain(vesselModel);
    }

    /// <summary>
    /// Queries a vessel by its operator.
    /// </summary>
    /// <param name="vesselOperator">The operator of the vessel.</param>
    /// <returns>The corresponding Vessel if found; otherwise null.</returns>
    public async Task<Vessel?> QueriesVesselByOp(ShippingAgentId vesselOperator)
    {
        try
        {
            VesselModel? vesselModel = await _context.Set<VesselModel>()
                .Include(v => v.VesselType)
                .Include(v => v.Dock)
                .Include(v => v.ShippingAgent)
                .FirstOrDefaultAsync(c => c.ShippingAgent.ShippingAgentId == vesselOperator.Value);
            return vesselModel == null ? null : _vesselMapper.ToDomain(vesselModel);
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
    public async Task<IEnumerable<Vessel?>> QueriesVesselsByType(VesselTypeName vesselTypeName)
    {
        // Query the Vessels table including the VesselType navigation property
        var vessels = await _context.Set<VesselModel>()
            .Include(v => v.VesselType)
            .Include(v => v.ShippingAgent)
            .Include(v => v.Dock)
            .Where(v => v.VesselType.VesselTypeName == vesselTypeName.Value)
            .ToListAsync();  // Execute the query

        // Map data models to domain objects and return
        return Task.FromResult(_vesselMapper.ToDomainList(vessels)).Result ;
    }

    /// <summary>
    /// Adds a new vessel to the database.
    /// </summary>
    /// <param name="vessel">The vessel domain object to add.</param>
    /// <returns>The persisted Vessel domain object.</returns>
    public async Task<Vessel?> AddVessel(Vessel vessel)
    {        
        VesselModel vesselModel = _vesselMapper.ToDataModel(vessel);
        
        var trackedVesselType = await ResolveTrackedVesselTypeAsync(vesselModel.VesselType);
        var trackedDock = await ResolveTrackedDockAsync(vesselModel.Dock);
        
        vesselModel.VesselType = trackedVesselType;
        vesselModel.Dock = trackedDock;
        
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
    /// <param name="imo">The existing vessel to update.</param>
    /// <param name="errorMessages">List to collect error messages during update.</param>
    /// <returns>The updated Vessel if successful; otherwise null.</returns>
    public async Task<Vessel?> UpdateVessel(Vessel vessel, IMO imo, List<string> errorMessages)
    { 
        VesselModel vesselModel = _vesselMapper.ToDataModel(vessel);
        VesselModel? existingVesselModel = await _context.Set<VesselModel>()
            .Include(v => v.VesselType)
            .Include(v => v.ShippingAgent)
            .Include(v => v.Dock)
            .FirstOrDefaultAsync(c => c.IMO == imo.Value);
        
        if (existingVesselModel == null)
            return null;
        
        _vesselMapper.UpdateDataModel(existingVesselModel, vesselModel);
        
        var trackedVesselType = await ResolveTrackedVesselTypeAsync(vesselModel.VesselType);
        existingVesselModel.VesselType = trackedVesselType;
        
        var trackedDock = await ResolveTrackedDockAsync(vesselModel.Dock);
        existingVesselModel.Dock = trackedDock;
        
        var trackedShippingAgent = await ResolveTrackedShippingAgentAsync(vesselModel.ShippingAgent);
        existingVesselModel.ShippingAgent = trackedShippingAgent;
        
        _context.Entry(existingVesselModel).State = EntityState.Modified;
        await _context.SaveChangesAsync();
        return _vesselMapper.ToDomain(existingVesselModel);
    }
    
    private async Task<VesselTypeModel> ResolveTrackedVesselTypeAsync(VesselTypeModel incoming)
    {
        if (incoming == null) throw new ArgumentNullException(nameof(incoming));

        // Normalize the name
        var nameNormalized = incoming.VesselTypeName?.Trim();
        if (string.IsNullOrEmpty(nameNormalized))
            throw new ArgumentException("VesselTypeName cannot be null or empty", nameof(incoming));

        var lowerName = nameNormalized.ToLowerInvariant();

        // Try to find existing vessel type in the database
        var existing = await _context.Set<VesselTypeModel>()
            .FirstOrDefaultAsync(vt => vt.VesselTypeName.ToLower() == lowerName);

        if (existing != null)
            return existing;

        // If not found, create new and attach to context
        var newModel = new VesselTypeModel { VesselTypeName = nameNormalized };
        _context.Set<VesselTypeModel>().Add(newModel);

        return newModel;
    }

    private async Task<DockDataModel> ResolveTrackedDockAsync(DockDataModel incoming)
    {
        if (incoming == null) throw new ArgumentNullException(nameof(incoming));

        // Normalize the name
        var nameNormalized = incoming.DockId.Trim();
        if (string.IsNullOrEmpty(nameNormalized))
            throw new ArgumentException("DockID cannot be null or empty", nameof(incoming));

        var lowerName = nameNormalized.ToLowerInvariant();

        // Try to find existing vessel type in the database
        var existing = await _context.Set<DockDataModel>()
            .FirstOrDefaultAsync(vt => vt.DockId.ToLower() == lowerName);

        if (existing != null)
            return existing;

        // If not found, create new and attach to context
        var newModel = new DockDataModel { DockId = nameNormalized };
        _context.Set<DockDataModel>().Add(newModel);

        return newModel;
    }
    
    private async Task<ShippingAgentModel> ResolveTrackedShippingAgentAsync(ShippingAgentModel incoming)
    {
        if (incoming == null) throw new ArgumentNullException(nameof(incoming));

        // Normalize the ID
        var idNormalized = incoming.ShippingAgentId.Trim();
        if (string.IsNullOrEmpty(idNormalized))
            throw new ArgumentException("ShippingAgentId cannot be null or empty", nameof(incoming));

        var lowerId = idNormalized.ToLowerInvariant();

        // Try to find existing ShippingAgent in the database
        var existing = await _context.Set<ShippingAgentModel>()
            .FirstOrDefaultAsync(sa => sa.ShippingAgentId.ToLower() == lowerId);

        if (existing != null)
            return existing;

        // If not found, create new and attach to context
        var newModel = new ShippingAgentModel
        {
            ShippingAgentId = idNormalized,
            Name = incoming.Name // keep the provided name
        };

        _context.Set<ShippingAgentModel>().Add(newModel);

        return newModel;
    }

}