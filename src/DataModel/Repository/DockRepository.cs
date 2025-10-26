using DataModel.Mapper;
using DataModel.Model;
using Domain.Model.Dock.Entities;
using Domain.Model.Dock.ValueObjects;
using Domain.Model.Shared;
using Domain.Repository;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.ChangeTracking;

namespace DataModel.Repository;

/// <summary>
/// Repository for managing Dock entities, providing methods to retrieve, register, and update docks in the database.
/// </summary>
public class DockRepository : GenericRepository<Dock>, IDockRepository
{
    /// <summary>
    /// Mapper for converting between Dock domain entities and Dock data models.
    /// </summary>
    private readonly DockMapper _dockMapper;

    /// <summary>
    /// Initializes a new instance of the <see cref="DockRepository"/> class.
    /// </summary>
    /// <param name="context">The database context.</param>
    /// <param name="mapper">The mapper for Dock entities.</param>
    public DockRepository(DbContext context, DockMapper mapper) :
        base(context)
    {
        _dockMapper = mapper;
    }

    /// <summary>
    /// Retrieves all docks from the database, including their associated vessel types.
    /// </summary>
    /// <returns>A collection of <see cref="Dock"/> entities.</returns> 
    public async Task<IEnumerable<Dock>> GetDocksAsync()
    {
        try
        {
            // Ensure VesselTypes are eager-loaded so mapper receives the collection
            var docksDataModel = await _context.Set<DockDataModel>()
                .Include(d => d.VesselTypes)
                .ToListAsync();

            return _dockMapper.ToDomain(docksDataModel);
        }
        catch (Exception e)
        {
            Console.WriteLine(e);
            throw;
        }
    }
    
    /// <summary>
    /// Retrieves a dock by its unique identifier.
    /// </summary>
    /// <param name="id">The unique identifier of the dock.</param>
    /// <returns>The <see cref="Dock"/> entity if found; otherwise, null.</returns>
    public async Task<Dock?> GetDockByDockIdAsync(DockId id)
    {
        var dockDataModel = await _context.Set<DockDataModel>()
            .Include(d => d.VesselTypes)
            .FirstOrDefaultAsync(d => d.DockId == id.Value);

        if (dockDataModel == null)
            return null;

        return _dockMapper.ToDomain(dockDataModel);
    }

    /// <summary>
    /// Retrieves a dock by its internal numeric persistence id (DB PK).
    /// </summary>
    /// <param name="id">The numeric DB id.</param>
    public async Task<Dock?> GetDockByInternalIdAsync(long id)
    {
        var dockDataModel = await _context.Set<DockDataModel>()
            .Include(d => d.VesselTypes)
            .FirstOrDefaultAsync(d => d.Id == id);

        if (dockDataModel == null) return null;
        return _dockMapper.ToDomain(dockDataModel);
    }

    /// <summary>
    /// Retrieves a dock by its name.
    /// Case-insensitive lookup to be robust against client casing differences.
    /// </summary>
    /// <param name="name">The name of the dock.</param>
    /// <returns>The <see cref="Dock"/> entity if found; otherwise, null.</returns>
    public async Task<Dock?> GetDockByNameAsync(DockName name)
    {
        if (name == null) return null;
        var lookup = name.Value.Trim().ToLowerInvariant();

        var dockDataModel = await _context.Set<DockDataModel>()
            .Include(d => d.VesselTypes)
            .FirstOrDefaultAsync(d => d.DockName != null && d.DockName.ToLower() == lookup);

        if (dockDataModel == null)
            return null;

        return _dockMapper.ToDomain(dockDataModel);
    }

    /// <summary>
    /// Retrieves docks that can accommodate a specific vessel type.
    /// </summary>
    /// <param name="vesselTypeName">The name of the vessel type.</param>
    /// <returns>A collection of <see cref="Dock"/> entities that can accommodate the specified vessel type.</returns>
    public async Task<IEnumerable<Dock>> GetDocksByVesselTypeAsync(Name vesselTypeName)
    {
        var docksDataModel = await _context.Set<DockDataModel>()
            .Include(d => d.VesselTypes)
            .Where(d => d.VesselTypes.Any(vt => vt.VesselTypeName == vesselTypeName.Value))
            .ToListAsync();

        return _dockMapper.ToDomain(docksDataModel);
    }

    /// <summary>
    /// Retrieves docks located in a specific location.
    /// </summary>
    /// <param name="location">The location to filter docks by.</param>
    /// <returns>A collection of <see cref="Dock"/> entities located in the specified location.</returns>
    public Task<IEnumerable<Dock>> GetDocksByLocationAsync(Location location)
    {
        var filteredDocks = _context.Set<DockDataModel>()
            .Include(d => d.VesselTypes)
            .Where(d => d.Location == location.Value)
            .ToListAsync();

        return Task.FromResult(_dockMapper.ToDomain(filteredDocks.Result));
    }
    
    /// <summary>
    /// Registers a new dock in the database.
    /// </summary>
    /// <param name="dock">The <see cref="Dock"/> entity to register.</param>
    /// <returns>The registered <see cref="Dock"/> entity.</returns>
    public async Task<Dock> Register(Dock dock)
    {
            DockDataModel dockDataModel = _dockMapper.ToDataModel(dock);

            // Resolve vessel types to tracked instances (existing + newly added)
            var trackedVesselTypes = await ResolveTrackedVesselTypesAsync(dockDataModel.VesselTypes);

            dockDataModel.VesselTypes = trackedVesselTypes;

            EntityEntry<DockDataModel> dockDataModelEntityEntry = _context.Set<DockDataModel>().Add(dockDataModel);

            await _context.SaveChangesAsync();

            DockDataModel dockDataModelSaved = dockDataModelEntityEntry.Entity;

            Dock dockSaved = _dockMapper.ToDomain(dockDataModelSaved);
            
            return dockSaved;
    }

    /// <summary>
    /// Updates an existing dock in the database.
    /// </summary>
    /// <param name="currentDockId">The current unique identifier of the dock to update.</param>
    /// <param name="dock">The updated <see cref="Dock"/> entity.</param>
    /// <param name="errorMessages">A list to collect error messages during the update process.</param>
    /// <returns>The updated <see cref="Dock"/> entity if successful; otherwise, null.</returns>
    public async Task<Dock?> Update(DockId currentDockId, Dock dock, List<string> errorMessages)
    {
        if (string.IsNullOrWhiteSpace(currentDockId.Value))
        {
            errorMessages.Add("Invalid currentDockId");
            return null;
        }

        DockDataModel? dockDataModel = await _context.Set<DockDataModel>()
            .Include(d => d.VesselTypes)
            .FirstOrDefaultAsync(d => d.DockId == currentDockId.Value);

        if (dockDataModel == null)
        {
            errorMessages.Add("Not found");
            return null;
        }

        _dockMapper.UpdateDataModel(dockDataModel, dock);

        // Resolve vessel types to tracked instances and update navigation in-place
        var trackedVesselTypes2 = await ResolveTrackedVesselTypesAsync(dockDataModel.VesselTypes);
        dockDataModel.VesselTypes.Clear();
        foreach (var vt in trackedVesselTypes2)
            dockDataModel.VesselTypes.Add(vt);

        _context.Entry(dockDataModel).State = EntityState.Modified;

        await _context.SaveChangesAsync();

        return _dockMapper.ToDomain(dockDataModel);
    }

    /// <summary>
    /// Checks if a dock exists by its name (case-insensitive).
    /// </summary>
    /// <param name="name">The name of the dock.</param>
    /// <returns>True if a dock with the specified name exists; otherwise, false.</returns>
    public async Task<bool> DockExistsName(DockName name)
    {
        if (name == null) return false;
        var lookup = name.Value.Trim().ToLowerInvariant();
        return await _context.Set<DockDataModel>().AnyAsync(e => e.DockName != null && e.DockName.ToLower() == lookup);
    }

    /// <summary>
    /// Checks if a dock exists by its unique identifier.
    /// </summary>
    /// <param name="id">The unique identifier of the dock.</param>
    /// <returns>True if a dock with the specified identifier exists; otherwise, false.</returns>
    public async Task<bool> DockExistsDockId(DockId id)
    {
        return await _context.Set<DockDataModel>().AnyAsync(e => e.DockId == id.Value);
    }

    /// <summary>
    /// Helper: normalizes incoming VesselTypeModel list, finds existing tracked instances in the DbContext,
    /// creates missing ones, and returns a deduplicated list of tracked VesselTypeModel.
    /// </summary>
    private async Task<List<VesselTypeModel>> ResolveTrackedVesselTypesAsync(IEnumerable<VesselTypeModel> incoming)
    {
        // Extract and normalize names
        var incomingNames = incoming
            .Select(v => v.VesselTypeName.Trim())
            .Where(n => !string.IsNullOrEmpty(n))
            .ToList();

        var pairs = incomingNames
            .Select(n => new { Original = n, Lower = n.ToLowerInvariant() })
            .GroupBy(x => x.Lower)
            .Select(g => g.First())
            .ToList();

        var lowers = pairs.Select(p => p.Lower).ToList();

        // Load existing tracked models from DB matching normalized names
        var trackedFromDb = new List<VesselTypeModel>();
        if (lowers.Any())
        {
            trackedFromDb = await _context.Set<VesselTypeModel>()
                .Where(vt => lowers.Contains(vt.VesselTypeName.ToLower()))
                .ToListAsync();
        }

        var existingLower = trackedFromDb
            .Select(v => v.VesselTypeName.Trim().ToLowerInvariant())
            .ToHashSet();

        // Create any missing VesselTypeModel instances and attach them to context
        foreach (var p in pairs.Where(p => !existingLower.Contains(p.Lower)))
        {
            var newModel = new VesselTypeModel { VesselTypeName = p.Original };
            _context.Set<VesselTypeModel>().Add(newModel);
            trackedFromDb.Add(newModel);
            existingLower.Add(p.Lower);
        }

        // Deduplicate by normalized name to be safe
        var result = trackedFromDb
            .GroupBy(v => v.VesselTypeName.Trim().ToLowerInvariant())
            .Select(g => g.First())
            .ToList();

        return result;
    }
}
