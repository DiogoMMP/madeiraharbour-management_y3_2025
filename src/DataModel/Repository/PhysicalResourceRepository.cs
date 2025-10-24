using DataModel.Mapper;
using Domain.Model.PhysicalResource.Entities;
using Domain.Model.Qualification.Entities;
using Domain.Repository;
using Microsoft.EntityFrameworkCore;
using DataModel.Model;

namespace DataModel.Repository;

/// <summary>
/// Repository class for managing PhysicalResource entities (DataModel implementation).
/// Modeled after <see cref="StaffRepository"/>. Note: the current <see cref="PhysicalResourceModel"/>
/// contains columns for type/status/description/setup and capacity; repository methods
/// below use those columns when available.
/// </summary>
public class PhysicalResourceRepository : GenericRepository<PhysicalResource>, IPhysicalResourceRepository
{
    private readonly PhysicalResourceMapper _mapper;

    public PhysicalResourceRepository(DbContext context, PhysicalResourceMapper mapper) : base(context)
    {
        _mapper = mapper;
    }

    public async Task<IEnumerable<PhysicalResource>> GetPhysicalResourcesAsync()
    {
        var models = await _context.Set<PhysicalResourceModel>().ToListAsync();
        return _mapper.ToDomain(models);
    }

    public async Task<PhysicalResource?> GetPhysicalResourceByIdAsync(string physicalResourceId)
    {
        // Treat the string identifier as the business code (PhysicalResourceCode) rather than numeric DB id.
        if (string.IsNullOrWhiteSpace(physicalResourceId)) return null;

        var model = await _context.Set<PhysicalResourceModel>().FirstOrDefaultAsync(m => m.PhysicalResourceId == physicalResourceId);
        return _mapper.ToDomain(model);
    }

    public async Task<IEnumerable<PhysicalResource>> GetPhysicalResourcesByDescriptionAsync(string description)
    {
        if (string.IsNullOrWhiteSpace(description)) return Enumerable.Empty<PhysicalResource>();

        // Use EF.Functions.Like for SQL wildcard search; fall back to case-insensitive contains
        var models = await _context.Set<PhysicalResourceModel>()
            .Where(m => m.Description != null && EF.Functions.Like(m.Description!, $"%{description}%"))
            .ToListAsync();

        return _mapper.ToDomain(models);
    }

    public async Task<IEnumerable<PhysicalResource>> GetPhysicalResourcesByTypeAsync(Domain.Model.PhysicalResource.ValueObjects.PhysicalResourceType type)
    {
        var typeInt = (int)type;
        var models = await _context.Set<PhysicalResourceModel>()
            .Where(m => m.ResourceType.HasValue && m.ResourceType.Value == typeInt)
            .ToListAsync();

        return _mapper.ToDomain(models);
    }

    public async Task<IEnumerable<PhysicalResource>> GetPhysicalResourcesByStatusAsync(Domain.Model.PhysicalResource.ValueObjects.PhysicalResourceStatus status)
    {
        var statusInt = (int)status;
        var models = await _context.Set<PhysicalResourceModel>()
            .Where(m => m.Status.HasValue && m.Status.Value == statusInt)
            .ToListAsync();

        return _mapper.ToDomain(models);
    }

    public async Task<IEnumerable<PhysicalResource>> GetPhysicalResourcesByAssignedDockAsync(long dockId)
    {
        var models = await _context.Set<PhysicalResourceModel>()
            .Where(m => m.AssignedDockId.HasValue && m.AssignedDockId.Value == dockId)
            .ToListAsync();

        return _mapper.ToDomain(models);
    }

    public async Task<IEnumerable<PhysicalResource>> GetPhysicalResourcesByAssignedStorageAreaAsync(long storageAreaId)
    {
        var models = await _context.Set<PhysicalResourceModel>()
            .Where(m => m.AssignedStorageAreaId.HasValue && m.AssignedStorageAreaId.Value == storageAreaId)
            .ToListAsync();

        return _mapper.ToDomain(models);
    }

    public async Task<IEnumerable<PhysicalResource>> GetPhysicalResourcesByQualificationAsync(List<Qualification>? qualifications)
    {
        if (qualifications == null || !qualifications.Any()) return Enumerable.Empty<PhysicalResource>();

        // Extract qualification ids
        var qualificationIds = qualifications.Select(q => q.GetQualificationId()).ToHashSet(StringComparer.OrdinalIgnoreCase);

        // If Qualifications nav is configured in EF, we could query in the DB. For safety/flexibility, fetch models and filter in-memory.
        var models = await _context.Set<PhysicalResourceModel>().ToListAsync();
        var domains = _mapper.ToDomain(models);

        var filtered = domains.Where(d => d.GetQualificationsList() != null && d.GetQualificationsList().Any(q => qualificationIds.Contains(q.GetQualificationId())));

        return filtered;
    }

    public new async Task<PhysicalResource?> Add(PhysicalResource physicalResource)
    {
        PhysicalResourceModel model = _mapper.ToModel(physicalResource) ?? new PhysicalResourceModel();

        var entry = _context.Set<PhysicalResourceModel>().Add(model);
        await _context.SaveChangesAsync();

        var saved = entry.Entity;
        return _mapper.ToDomain(saved);
    }

    public async Task<PhysicalResource?> Update(string currentPhysicalResourceId, PhysicalResource physicalResource, List<string> errorMessages)
    {
        try
        {
            if (string.IsNullOrWhiteSpace(currentPhysicalResourceId))
            {
                errorMessages.Add("Invalid currentPhysicalResourceId");
                return null;
            }

            var model = await _context.Set<PhysicalResourceModel>().FirstOrDefaultAsync(m => m.PhysicalResourceId == currentPhysicalResourceId);

            if (model == null)
            {
                errorMessages.Add("Not found");
                return null;
            }

            // Prevent changing the business identifier (PhysicalResourceId) during update.
            // We compare the incoming domain object's PhysicalResourceId VO (if present)
            // with the currentPhysicalResourceId parameter and reject the update if they differ.
            try
            {
                var incomingVo = physicalResource?.GetPhysicalResourceId();
                if (incomingVo != null)
                {
                    var incomingValue = incomingVo.Value;
                    if (!string.IsNullOrWhiteSpace(incomingValue) && !string.Equals(incomingValue, currentPhysicalResourceId, StringComparison.Ordinal))
                    {
                        errorMessages.Add("PhysicalResourceId cannot be changed.");
                        return null;
                    }
                }
            }
            catch
            {
                // If the domain object does not expose the VO as expected, ignore and proceed.
            }

            // Update model fields from domain object using mapper; mapper intentionally does not overwrite PhysicalResourceCode.
            _mapper.UpdateModel(model, physicalResource);

            _context.Entry(model).State = EntityState.Modified;
            await _context.SaveChangesAsync();

            return _mapper.ToDomain(model);
        }
        catch (DbUpdateConcurrencyException)
        {
            if (!await PhysicalResourceExistsId(currentPhysicalResourceId))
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

    public async Task<PhysicalResource?> Deactivate(PhysicalResource physicalResource)
    {
        // Implement status update if model contains a Status column.
        var id = physicalResource.Id;
        var model = await _context.Set<PhysicalResourceModel>().FirstOrDefaultAsync(m => m.Id == id);
        if (model == null) return null;

        model.Status = (int)Domain.Model.PhysicalResource.ValueObjects.PhysicalResourceStatus.Inactive;

        _context.Entry(model).State = EntityState.Modified;
        await _context.SaveChangesAsync();

        return _mapper.ToDomain(model);
    }

    public async Task<PhysicalResource?> Activate(PhysicalResource physicalResource)
    {
        var id = physicalResource.Id;
        var model = await _context.Set<PhysicalResourceModel>().FirstOrDefaultAsync(m => m.Id == id);
        if (model == null) return null;

        model.Status = (int)Domain.Model.PhysicalResource.ValueObjects.PhysicalResourceStatus.Active;

        _context.Entry(model).State = EntityState.Modified;
        await _context.SaveChangesAsync();

        return _mapper.ToDomain(model);
    }

    public async Task<bool> PhysicalResourceExistsId(string id)
    {
        if (string.IsNullOrWhiteSpace(id)) return false;
        return await _context.Set<PhysicalResourceModel>().AnyAsync(e => e.PhysicalResourceId == id);
    }

    public async Task<bool> PhysicalResourceExistsCode(string code)
    {
        if (string.IsNullOrWhiteSpace(code)) return false;
        return await _context.Set<PhysicalResourceModel>().AnyAsync(e => e.PhysicalResourceId == code);
    }
}
