using DataModel.Mapper;
using DataModel.Model;
using Domain.Model.Shared;
using Domain.Model.VesselType.Entities;
using Domain.Repository;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.ChangeTracking;

namespace DataModel.Repository;

/// <summary>
/// Repository for managing VesselType entities.
/// </summary>
public class VesselTypeRepository : GenericRepository<VesselType>, IVesselTypeRepository
{
    /// <summary>
    /// Mapper for converting between VesselType domain and data models.
    /// </summary>
    private readonly VesselTypeMapper _vesselTypeMapper;
    
    /// <summary>
    /// Initializes a new instance of the <see cref="VesselTypeRepository"/> class.
    /// </summary>
    /// <param name="context"> The database context to be used by the repository. </param>
    /// <param name="mapper"> The mapper for converting between domain and data models.</param>    
    public VesselTypeRepository(DbContext context, VesselTypeMapper mapper) : base(context)
    {
        _vesselTypeMapper = mapper;
    }
    
    /// <summary>
    /// Retrieves all vessel types from the database.
    /// </summary>
    /// <returns> A task that represents the asynchronous operation. The task result contains an enumerable of
    /// <see cref="VesselType"/> entities. </returns>
    public async Task<IEnumerable<VesselType>> GetVesselTypesAsync()
    {
        IEnumerable<VesselTypeDataModel> vesselTypesDataModel = await _context.Set<VesselTypeDataModel>().ToListAsync();

        return _vesselTypeMapper.ToDomain(vesselTypesDataModel);
    }
    
    /// <summary>
    /// Retrieves a vessel type by its name.
    /// </summary>
    /// <param name="name"> The name of the vessel type to retrieve. </param>
    /// <returns> A task that represents the asynchronous operation. The task result contains the
    /// <see cref="VesselType"/> entity if found; otherwise, null. </returns>
    public async Task<VesselType?> GetVesselTypeByNameAsync(Name name)
    {
        try
        {
            VesselTypeDataModel? vesselTypeDataModel = await _context.Set<VesselTypeDataModel>()
                .FirstOrDefaultAsync(v => v.VesselTypeName == name.Value);

            if (vesselTypeDataModel == null)
                return null;

            return _vesselTypeMapper.ToDomain(vesselTypeDataModel);
        }
        catch
        {
            return null;
        }
    }
    
    /// <summary>
    /// Checks if a vessel type with the specified name exists in the database.
    /// </summary>
    /// <param name="name"> The name of the vessel type to check. </param>
    /// <returns> A task that represents the asynchronous operation. The task result contains true if
    /// a vessel type with the specified name exists; otherwise, false. </returns>
    public async Task<bool> VesselTypeExistsName(Name name)
    {
        return await _context.Set<VesselTypeDataModel>().AnyAsync(e => e.VesselTypeName == name.Value);
    }
    
    /// <summary>
    /// Registers a new vessel type in the database.
    /// </summary>
    /// <param name="vesselType"> The vessel type entity to be registered. </param>
    /// <returns> A task that represents the asynchronous operation. The task result contains the
    /// registered <see cref="VesselType"/> entity. </returns>  
    public async Task<VesselType?> Register(VesselType vesselType)
    {
        VesselTypeDataModel vesselTypeDataModel = _vesselTypeMapper.ToDataModel(vesselType);

        EntityEntry<VesselTypeDataModel> vesselTypeDataModelEntityEntry = _context.Set<VesselTypeDataModel>().Add(vesselTypeDataModel);

        await _context.SaveChangesAsync();

        VesselTypeDataModel vesselTypeDataModelSaved = vesselTypeDataModelEntityEntry.Entity;

        VesselType? vesselTypeSaved = _vesselTypeMapper.ToDomain(vesselTypeDataModelSaved);

        return vesselTypeSaved;
    }
    
    /// <summary>
    /// Updates an existing vessel type in the database.
    /// </summary>
    /// <param name="currentVesselTypeName"> The current name of the vessel type to be updated. </param>
    /// <param name="vesselType"> The vessel type entity with updated information. </param>
    /// <param name="errorMessages"> A list to collect error messages during the update process. </param>
    /// <returns> A task that represents the asynchronous operation. The task result contains the updated
    /// <see cref="VesselType"/> entity if the update was successful; otherwise, null. </returns>
    public async Task<VesselType?> Update(Name currentVesselTypeName, VesselType vesselType, List<string> errorMessages)
    {
        try
        {
            if (string.IsNullOrWhiteSpace(currentVesselTypeName.Value))
            {
                errorMessages.Add("Invalid currentVesselTypeName");
                return null;
            }

            VesselTypeDataModel? vesselTypeDataModel = await _context.Set<VesselTypeDataModel>()
                .FirstOrDefaultAsync(v => v.VesselTypeName == currentVesselTypeName.Value);

            if (vesselTypeDataModel == null)
            {
                errorMessages.Add("Not found");
                return null;
            }
            
            _vesselTypeMapper.UpdateDataModel(vesselTypeDataModel, vesselType);

            _context.Entry(vesselTypeDataModel).State = EntityState.Modified;

            await _context.SaveChangesAsync();
            
            return _vesselTypeMapper.ToDomain(vesselTypeDataModel);
        }
        catch (DbUpdateConcurrencyException)
        {
            if (!await VesselTypeExistsName(currentVesselTypeName))
            {
                errorMessages.Add("Not found");
                return null;
            }
            else
            {
                throw;
            }
        }
    }

}