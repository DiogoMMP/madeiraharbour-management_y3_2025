using DataModel.Mapper;
using Domain.Model.Qualification.Entities;
using Domain.Repository;
using Microsoft.EntityFrameworkCore;
using DataModel.Model;

namespace DataModel.Repository;

/// <summary>
/// Repository for managing Qualification entities.
/// </summary>
public class QualificationRepository : GenericRepository<Qualification>, IQualificationRepository
{
    /// <summary>
    /// Mapper for converting between Qualification domain and data models.
    /// </summary>
    private readonly QualificationMapper _qualificationMapper;

    /// <summary>
    /// Initializes a new instance of the <see cref="QualificationRepository"/> class.
    /// </summary>
    /// <param name="context">
    /// The database context to be used by the repository.
    /// </param>
    /// <param name="mapper">
    /// The mapper for converting between domain and data models.
    /// </param>
    public QualificationRepository(DbContext context, QualificationMapper mapper) : base(context)
    {
        _qualificationMapper = mapper;
    }

    /// <summary>
    /// Retrieves all qualifications from the database.
    /// </summary>
    /// <returns>
    /// A task that represents the asynchronous operation. The task result contains an enumerable of <see cref="Qualification"/> entities.
    /// </returns>
    public async Task<IEnumerable<Qualification>> GetQualificationsAsync()
    {
        IEnumerable<QualificationDataModel> qualificationsDataModel = await _context.Set<QualificationDataModel>().ToListAsync();

        return _qualificationMapper.ToDomain(qualificationsDataModel);
    }

    // Add a new qualification
    
    /// <summary>
    /// Adds a new qualification to the database.
    /// </summary>
    /// <param name="qualification">
    /// The qualification entity to be added.
    /// </param>
    /// <returns>
    /// A task that represents the asynchronous operation. The task result contains the added <see cref="Qualification"/> entity, or null if the operation failed.
    /// </returns>
    public new async Task<Qualification?> Add(Qualification qualification)
    {
        QualificationDataModel qualificationDataModel = _qualificationMapper.ToDataModel(qualification);

        Microsoft.EntityFrameworkCore.ChangeTracking.EntityEntry<QualificationDataModel> qualificationDataModelEntityEntry = _context.Set<QualificationDataModel>().Add(qualificationDataModel);

        await _context.SaveChangesAsync();

        QualificationDataModel qualificationDataModelSaved = qualificationDataModelEntityEntry.Entity;

        Qualification? qualificationSaved = _qualificationMapper.ToDomain(qualificationDataModelSaved);

        return qualificationSaved;
    }

    /// <summary>
    /// Retrieves a qualification by its name.
    /// </summary>
    /// <param name="name">
    /// The name of the qualification to retrieve.
    /// </param>
    /// <returns>
    /// A task that represents the asynchronous operation. The task result contains the <see cref="Qualification"/> entity if found; otherwise, null.
    /// </returns>
    public async Task<Qualification?> GetQualificationByNameAsync(string name)
    {
        try
        {
            if (string.IsNullOrWhiteSpace(name)) return null;

            var search = name.Trim().ToLowerInvariant();

            // Try exact (case-insensitive) match first, then fallback to contains (also case-insensitive).
            QualificationDataModel? qualificationDataModel = await _context.Set<QualificationDataModel>()
                    .FirstOrDefaultAsync(c => c.QualificationName != null && (c.QualificationName.ToLower() == search || c.QualificationName.ToLower().Contains(search)));

            if (qualificationDataModel == null)
                return null;

            return _qualificationMapper.ToDomain(qualificationDataModel);
        }
        catch
        {
            return null;
        }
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
    public async Task<Qualification?> GetQualificationByQualificationIdAsync(string qualificationId)
    {
        try
        {
            QualificationDataModel? qualificationDataModel = await _context.Set<QualificationDataModel>()
                    .FirstOrDefaultAsync(c => c.QualificationId == qualificationId);

            if (qualificationDataModel == null)
                return null;

            return _qualificationMapper.ToDomain(qualificationDataModel);
        }
        catch
        {
            return null;
        }
    }
    
    /// <summary>
    /// Checks if a qualification exists by its name.
    /// </summary>
    /// <param name="name">
    /// The name of the qualification to check.
    /// </param>
    /// <returns>
    /// A task that represents the asynchronous operation. The task result contains true if a qualification with the specified name exists; otherwise, false.
    /// </returns>
    public async Task<bool> QualificationExistsName(string name)
    {
        return await _context.Set<QualificationDataModel>().AnyAsync(e => e.QualificationName == name);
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
    public async Task<bool> QualificationExistsId(string id)
    {
        return await _context.Set<QualificationDataModel>().AnyAsync(e => e.QualificationId == id);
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
    public async Task<Qualification?> Update(string currentQualificationId, Qualification qualification, List<string> errorMessages)
    {
        try
        {
            if (string.IsNullOrWhiteSpace(currentQualificationId))
            {
                errorMessages.Add("Invalid currentQualificationId");
                return null;
            }

            QualificationDataModel? qualificationDataModel = await _context.Set<QualificationDataModel>()
                .FirstOrDefaultAsync(q => q.QualificationId == currentQualificationId);

            if (qualificationDataModel == null)
            {
                errorMessages.Add("Not found");
                return null;
            }

            // Apply changes from domain object (which may contain updated QualificationId/Name)
            _qualificationMapper.UpdateDataModel(qualificationDataModel, qualification);

            _context.Entry(qualificationDataModel).State = EntityState.Modified;

            await _context.SaveChangesAsync();

            // Return the persisted entity mapped back to domain
            return _qualificationMapper.ToDomain(qualificationDataModel);
        }
        catch (DbUpdateConcurrencyException)
        {
            if (!await QualificationExistsId(currentQualificationId))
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