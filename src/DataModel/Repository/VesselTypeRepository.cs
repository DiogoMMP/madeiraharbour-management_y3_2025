namespace DataModel.Repository;

using DataModel.Mapper;
using Domain.Model.VesselType.Entities;
using Domain.Repository;
using Microsoft.EntityFrameworkCore;
using DataModel.Model;

/// <summary>
/// Repository for managing VesselType entities.
/// Provides methods to add, update, and query vessel types from the database.
/// </summary>
public class VesselTypeRepository : GenericRepository<VesselType>, IVesselTypeRepository
{
    private readonly VesselTypeMapper _vesselTypeMapper;

    /// <summary>
    /// Initializes a new instance of the VesselTypeRepository with the given context and mapper.
    /// </summary>
    /// <param name="context">The database context for EF Core.</param>
    /// <param name="mapper">Mapper to convert between domain and data model objects.</param>
    public VesselTypeRepository(DbContext context, VesselTypeMapper mapper) : base(context)
    {
        _vesselTypeMapper = mapper;
    }

    /// <summary>
    /// Retrieves all vessel types from the database.
    /// </summary>
    /// <returns>A collection of VesselType domain objects.</returns>
    public async Task<IEnumerable<VesselType>> GetVesselTypesAsync()
    {
        IEnumerable<VesselTypeModel?> vesselTypeModel = await _context.Set<VesselTypeModel>().ToListAsync();
        return _vesselTypeMapper.ToDomainList(vesselTypeModel);
    }

    /// <summary>
    /// Queries a vessel type by its name.
    /// </summary>
    /// <param name="vesselTypeName">The name of the vessel type to find.</param>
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
    /// Queries a vessel type by its description.
    /// </summary>
    /// <param name="vesselTypeDesc">The description of the vessel type to find.</param>
    /// <returns>The corresponding VesselType if found; otherwise null.</returns>
    public async Task<VesselType?> QueriesVesselTypeByDesc(string? vesselTypeDesc)
    {
        try
        {
            VesselTypeModel? vesselTypeModel = await _context.Set<VesselTypeModel>()
                .FirstOrDefaultAsync(c => c.Description == vesselTypeDesc);
            return vesselTypeModel == null ? null : _vesselTypeMapper.ToDomain(vesselTypeModel);
        }
        catch
        {
            return null;
        }
    }

    /// <summary>
    /// Checks if a vessel type already exists by its name.
    /// </summary>
    /// <param name="vesselType">The vessel type domain object to check.</param>
    /// <returns>The existing VesselType if found; otherwise null.</returns>
    public async Task<VesselType?> CheckVesselTypeExist(VesselType vesselType)
    {
        return await QueriesVesselTypeByName(_vesselTypeMapper.ToDataModel(vesselType).VesselTypeName);
    }

    /// <summary>
    /// Adds a new vessel type to the database.
    /// </summary>
    /// <param name="vesselType">The vessel type domain object to add.</param>
    /// <returns>The persisted VesselType domain object.</returns>
    public async Task<VesselType?> AddVesselType(VesselType vesselType)
    {
        VesselTypeModel vesselTypeModel = _vesselTypeMapper.ToDataModel(vesselType);
        var entityEntry = _context.Set<VesselTypeModel>().Add(vesselTypeModel);
        await _context.SaveChangesAsync();
        return _vesselTypeMapper.ToDomain(entityEntry.Entity);
    }

    /// <summary>
    /// Updates an existing vessel type in the database.
    /// </summary>
    /// <param name="vesselType">The vessel type domain object with updated values.</param>
    /// <param name="errorMessages">List to collect errors during the update process.</param>
    /// <returns>The updated VesselType if successful; otherwise null.</returns>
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
        _vesselTypeMapper.UpdateDataModel(updVesselTypeModel, vesselTypeModel);
        _context.Entry(updVesselTypeModel).State = EntityState.Modified;
        await _context.SaveChangesAsync();
        return _vesselTypeMapper.ToDomain(updVesselTypeModel);
    }
}
