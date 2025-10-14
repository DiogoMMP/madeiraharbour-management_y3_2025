using DataModel.Mapper;
using Domain.Model.Qualification.Entities;
using Domain.Repository;
using Microsoft.EntityFrameworkCore;
using DataModel.Model;

namespace DataModel.Repository;

public class QualificationRepository : GenericRepository<Qualification>, IQualificationRepository
{
    private readonly QualificationMapper _qualificationMapper;

    public QualificationRepository(DbContext context, QualificationMapper mapper) : base(context)
    {
        _qualificationMapper = mapper;
    }

    // Get all qualifications
    public async Task<IEnumerable<Qualification>> GetQualificationsAsync()
    {
        IEnumerable<QualificationDataModel> qualificationsDataModel = await _context.Set<QualificationDataModel>().ToListAsync();

        return _qualificationMapper.ToDomain(qualificationsDataModel);
    }

    // Add a new qualification
    public new async Task<Qualification?> Add(Qualification qualification)
    {
        QualificationDataModel qualificationDataModel = _qualificationMapper.ToDataModel(qualification);

        Microsoft.EntityFrameworkCore.ChangeTracking.EntityEntry<QualificationDataModel> qualificationDataModelEntityEntry = _context.Set<QualificationDataModel>().Add(qualificationDataModel);

        await _context.SaveChangesAsync();

        QualificationDataModel qualificationDataModelSaved = qualificationDataModelEntityEntry.Entity;

        Qualification qualificationSaved = _qualificationMapper.ToDomain(qualificationDataModelSaved);

        return qualificationSaved;
    }
    
    // Get qualification by Name
    public async Task<Qualification?> GetQualificationByNameAsync(string name)
    {
        try
        {
            QualificationDataModel? qualificationDataModel = await _context.Set<QualificationDataModel>()
                    .FirstOrDefaultAsync(c => c.QualificationName == name);

            if (qualificationDataModel == null)
                return null;

            return _qualificationMapper.ToDomain(qualificationDataModel);
        }
        catch
        {
            return null;
        }
    }

    // Get qualification by QualificationId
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

    // Check if a qualification exists by Name
    public async Task<bool> QualificationExistsName(string name)
    {
        return await _context.Set<QualificationDataModel>().AnyAsync(e => e.QualificationName == name);
    }

    // Check if a qualification exists by QualificationId
    public async Task<bool> QualificationExistsId(string id)
    {
        return await _context.Set<QualificationDataModel>().AnyAsync(e => e.QualificationId == id);
    }
    
    // Update an existing qualification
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