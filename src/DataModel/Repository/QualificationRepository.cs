using Domain.Model.Qualification.Entities;
using Domain.Repository;

namespace DataModel.Repository;

using Microsoft.EntityFrameworkCore;

using DataModel.Model;
using DataModel.Mapper;

using Microsoft.EntityFrameworkCore.ChangeTracking;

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
        try
        {
            IEnumerable<QualificationDataModel> qualificationsDataModel = await _context.Set<QualificationDataModel>()
                    .ToListAsync();

            return _qualificationMapper.ToDomain(qualificationsDataModel);
        }
        catch
        {
            throw;
        }
    }

    // Get qualification by ID
    public async Task<Qualification?> GetQualificationByIdAsync(long id)
    {
        try
        {
            QualificationDataModel qualificationDataModel = await _context.Set<QualificationDataModel>()
                    .FirstAsync(c => c.Id == id);

            Qualification qualification = _qualificationMapper.ToDomain(qualificationDataModel);

            return qualification;
        }
        catch
        {
            return null;
        }
    }

    // Add a new qualification
    public async Task<Qualification> Add(Qualification qualification)
    {
        try
        {
            QualificationDataModel qualificationDataModel = _qualificationMapper.ToDataModel(qualification);

            EntityEntry<QualificationDataModel> qualificationDataModelEntityEntry = _context.Set<QualificationDataModel>().Add(qualificationDataModel);

            await _context.SaveChangesAsync();

            QualificationDataModel qualificationDataModelSaved = qualificationDataModelEntityEntry.Entity;

            Qualification qualificationSaved = _qualificationMapper.ToDomain(qualificationDataModelSaved);

            return qualificationSaved;
        }
        catch
        {
            throw;
        }
    }

    // Update an existing qualification
    public async Task<Qualification?> Update(Qualification qualification, List<string> errorMessages)
    {
        try
        {
            QualificationDataModel qualificationDataModel = await _context.Set<QualificationDataModel>()
                    .FirstAsync(c => c.Id == qualification.Id);

            _qualificationMapper.UpdateDataModel(qualificationDataModel, qualification);

            _context.Entry(qualificationDataModel).State = EntityState.Modified;

            await _context.SaveChangesAsync();

            return qualification;
        }
        catch (DbUpdateConcurrencyException)
        {
            if (!await QualificationExists(qualification.Id))
            {
                errorMessages.Add("Not found");
            }
            else
            {
                throw;
            }

            return null;
        }
        catch
        {
            throw;
        }
    }

    // Check if a qualification exists by ID
    public async Task<bool> QualificationExists(long id)
    {
        return await _context.Set<QualificationDataModel>().AnyAsync(e => e.Id == id);
    }

    // Get qualification by Name
    public async Task<Qualification?> GetQualificationByNameAsync(string name)
    {
        try
        {
            QualificationDataModel qualificationDataModel = await _context.Set<QualificationDataModel>()
                    .FirstAsync(c => c.QualificationName == name);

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
            QualificationDataModel qualificationDataModel = await _context.Set<QualificationDataModel>()
                    .FirstAsync(c => c.QualificationId == qualificationId);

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

    
}