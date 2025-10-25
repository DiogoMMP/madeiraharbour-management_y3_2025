using DataModel.Mapper;
using Domain.Model.PhysicalResource.Entities;
using Domain.Model.Qualification.Entities;
using Domain.Repository;
using Microsoft.EntityFrameworkCore;
using DataModel.Model;
using Domain.Model.Dock.ValueObjects;
using Domain.Model.Dock.Entities;
using System.Diagnostics;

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
    private readonly IDockRepository _dockRepository;

    public PhysicalResourceRepository(DbContext context, PhysicalResourceMapper mapper, IDockRepository dockRepository)
        : base(context)
    {
        _mapper = mapper;
        _dockRepository = dockRepository;
    }

    public async Task<IEnumerable<PhysicalResource>> GetPhysicalResourcesAsync()
    {
        var models = await _context.Set<PhysicalResourceModel>().Include(m => m.Qualifications).ToListAsync();
        var domains = _mapper.ToDomain(models).ToList();

        // Resolve assigned docks by name to domain objects using dock repository
        foreach (var m in models)
        {
            try
            {
                if (!string.IsNullOrWhiteSpace(m.AssignedDockName))
                {
                    var dock = await _dockRepository.GetDockByNameAsync(DockName.Create(m.AssignedDockName));
                    if (dock != null)
                    {
                        // Find corresponding domain instance by business id or model id
                        var domain = domains.FirstOrDefault(d => d.Id == m.Id);
                        if (domain != null)
                        {
                            domain.AssignDock(dock);
                        }
                    }
                }
            }
            catch (Exception ex)
            {
                Debug.WriteLine(ex.Message);
            }
        }

        return domains;
    }

    public async Task<PhysicalResource?> GetPhysicalResourceByIdAsync(string physicalResourceId)
    {
        // Treat the string identifier as the business code (PhysicalResourceCode) rather than numeric DB id.
        if (string.IsNullOrWhiteSpace(physicalResourceId)) return null;

        var model = await _context.Set<PhysicalResourceModel>().Include(m => m.Qualifications)
            .FirstOrDefaultAsync(m => m.PhysicalResourceId == physicalResourceId);
        var domain = _mapper.ToDomain(model);

        // Resolve assigned dock if present
        if (domain != null && model != null && !string.IsNullOrWhiteSpace(model.AssignedDockName))
        {
            try
            {
                var dock = await _dockRepository.GetDockByNameAsync(DockName.Create(model.AssignedDockName));
                if (dock != null) domain.AssignDock(dock);
            }
            catch (Exception ex)
            {
                Debug.WriteLine(ex.Message);
            }
        }

        return domain;
    }

    public async Task<IEnumerable<PhysicalResource>> GetPhysicalResourcesByDescriptionAsync(string description)
    {
        if (string.IsNullOrWhiteSpace(description)) return Enumerable.Empty<PhysicalResource>();

        // Use EF.Functions.Like for SQL wildcard search; fall back to case-insensitive contains
        var models = await _context.Set<PhysicalResourceModel>()
            .Include(m => m.Qualifications)
            .Where(m => m.Description != null && EF.Functions.Like(m.Description!, $"%{description}%"))
            .ToListAsync();

        var domains = _mapper.ToDomain(models).ToList();

        // Resolve assigned docks for returned items
        foreach (var m in models)
        {
            try
            {
                if (!string.IsNullOrWhiteSpace(m.AssignedDockName))
                {
                    var dock = await _dockRepository.GetDockByNameAsync(DockName.Create(m.AssignedDockName));
                    if (dock != null)
                    {
                        var domain = domains.FirstOrDefault(d => d.Id == m.Id);
                        if (domain != null) domain.AssignDock(dock);
                    }
                }
            }
            catch (Exception ex)
            {
                Debug.WriteLine(ex.Message);
            }
        }

        return domains;
    }

    public async Task<IEnumerable<PhysicalResource>> GetPhysicalResourcesByTypeAsync(
        Domain.Model.PhysicalResource.ValueObjects.PhysicalResourceType type)
    {
        var typeInt = (int)type;
        var models = await _context.Set<PhysicalResourceModel>()
            .Include(m => m.Qualifications)
            .Where(m => m.ResourceType.HasValue && m.ResourceType.Value == typeInt)
            .ToListAsync();

        var domains = _mapper.ToDomain(models).ToList();

        // Resolve assigned docks for returned items
        foreach (var m in models)
        {
            try
            {
                if (!string.IsNullOrWhiteSpace(m.AssignedDockName))
                {
                    var dock = await _dockRepository.GetDockByNameAsync(DockName.Create(m.AssignedDockName));
                    if (dock != null)
                    {
                        var domain = domains.FirstOrDefault(d => d.Id == m.Id);
                        if (domain != null) domain.AssignDock(dock);
                    }
                }
            }
            catch (Exception ex)
            {
                Debug.WriteLine(ex.Message);
            }
        }

        return domains;
    }

    public async Task<IEnumerable<PhysicalResource>> GetPhysicalResourcesByStatusAsync(
        Domain.Model.PhysicalResource.ValueObjects.PhysicalResourceStatus status)
    {
        var statusInt = (int)status;
        var models = await _context.Set<PhysicalResourceModel>()
            .Include(m => m.Qualifications)
            .Where(m => m.Status.HasValue && m.Status.Value == statusInt)
            .ToListAsync();

        var domains = _mapper.ToDomain(models).ToList();

        // Resolve assigned docks for returned items
        foreach (var m in models)
        {
            try
            {
                if (!string.IsNullOrWhiteSpace(m.AssignedDockName))
                {
                    var dock = await _dock_repository_GetByNameSafe(m.AssignedDockName);
                    if (dock != null)
                    {
                        var domain = domains.FirstOrDefault(d => d.Id == m.Id);
                        if (domain != null) domain.AssignDock(dock);
                    }
                }
            }
            catch (Exception ex)
            {
                Debug.WriteLine(ex.Message);
            }
        }

        return domains;
    }

    // Accept dock name for lookup instead of numeric id
    public async Task<IEnumerable<PhysicalResource>> GetPhysicalResourcesByAssignedDockAsync(string dockName)
    {
        if (string.IsNullOrWhiteSpace(dockName)) return Enumerable.Empty<PhysicalResource>();

        var models = await _context.Set<PhysicalResourceModel>()
            .Include(m => m.Qualifications)
            .Where(m => m.AssignedDockName != null && m.AssignedDockName == dockName)
            .ToListAsync();

        var domains = _mapper.ToDomain(models).ToList();

        // Resolve assigned dock for these models (they should all have the same name)
        try
        {
            var dock = await _dockRepository.GetDockByNameAsync(DockName.Create(dockName));
            if (dock != null)
            {
                foreach (var d in domains)
                {
                    d.AssignDock(dock);
                }
            }
        }
        catch (Exception ex)
        {
            Debug.WriteLine(ex.Message);
        }

        return domains;
    }

    public async Task<IEnumerable<PhysicalResource>> GetPhysicalResourcesByAssignedStorageAreaAsync(long storageAreaId)
    {
        var models = await _context.Set<PhysicalResourceModel>()
            .Include(m => m.Qualifications)
            .Where(m => m.AssignedStorageAreaId.HasValue && m.AssignedStorageAreaId.Value == storageAreaId)
            .ToListAsync();

        var domains = _mapper.ToDomain(models).ToList();

        // Resolve assigned docks for returned items
        foreach (var m in models)
        {
            try
            {
                if (!string.IsNullOrWhiteSpace(m.AssignedDockName))
                {
                    var dock = await _dockRepository.GetDockByNameAsync(DockName.Create(m.AssignedDockName));
                    if (dock != null)
                    {
                        var domain = domains.FirstOrDefault(d => d.Id == m.Id);
                        if (domain != null) domain.AssignDock(dock);
                    }
                }
            }
            catch (Exception ex)
            {
                Debug.WriteLine(ex.Message);
            }
        }

        return domains;
    }

    public async Task<IEnumerable<PhysicalResource>> GetPhysicalResourcesByQualificationAsync(
        List<Qualification>? qualifications)
    {
        if (qualifications == null || !qualifications.Any()) return Enumerable.Empty<PhysicalResource>();

        // Extract qualification ids
        var qualificationIds = qualifications.Select(q => q.GetQualificationId())
            .ToHashSet(StringComparer.OrdinalIgnoreCase);

        // If Qualifications nav is configured in EF, we could query in the DB. For safety/flexibility, fetch models and filter in-memory.
        var models = await _context.Set<PhysicalResourceModel>().ToListAsync();
        var domains = _mapper.ToDomain(models).ToList();

        var filtered = domains.Where(d =>
            d.GetQualificationsList().Any(q => qualificationIds.Contains(q.GetQualificationId())));

        return filtered;
    }

    public new async Task<PhysicalResource?> Add(PhysicalResource physicalResource)
    {
        // Validate requested qualifications exist before attempting to map/persist.
        try
        {
            var qlist = physicalResource.GetQualificationsList();
            if (qlist.Any())
            {
                var desiredIds = qlist.Select(q => q.GetQualificationId()).Where(s => !string.IsNullOrWhiteSpace(s))
                    .ToHashSet(StringComparer.OrdinalIgnoreCase);
                if (desiredIds.Any())
                {
                    var found = await _context.Set<QualificationDataModel>()
                        .Where(q => desiredIds.Contains(q.QualificationId)).Select(q => q.QualificationId)
                        .ToListAsync();
                    var missing = desiredIds.Except(found, StringComparer.OrdinalIgnoreCase).ToList();
                    if (missing.Any())
                    {
                        throw new InvalidOperationException($"Missing qualifications: {string.Join(',', missing)}");
                    }
                }
            }
        }
        catch (InvalidOperationException)
        {
            // rethrow to be handled by outer service try/catch to provide user-facing errors
            throw;
        }
        catch
        {
            // if validation fails for unexpected reasons, continue and let mapping fail later
        }

        // Pass a resolver that prefers the DbContext local cache (tracked entities) and falls back to querying the DB.
        PhysicalResourceModel model = _mapper.ToModel(physicalResource, qid =>
        {
            try
            {
                var local = _context.Set<QualificationDataModel>().Local.FirstOrDefault(x => x.QualificationId == qid);
                if (local != null) return local;
                return _context.Set<QualificationDataModel>().FirstOrDefault(x => x.QualificationId == qid);
            }
            catch
            {
                return null;
            }
        }) ?? new PhysicalResourceModel();

        // If mapper returned a list of QualificationDataModel instances, ensure they are attached to the context as Unchanged
        if (model.Qualifications != null && model.Qualifications.Any())
        {
            foreach (var qdm in model.Qualifications.ToList())
            {
                try
                {
                    var tracked = _context.Set<QualificationDataModel>().Local
                        .FirstOrDefault(x => x.QualificationId == qdm.QualificationId);
                    if (tracked != null)
                    {
                        // replace with tracked instance to avoid EF treating it as new
                        // (note: entry.Entity might already be qdm but ensure state is Unchanged)
                        _context.Entry(tracked).State = EntityState.Unchanged;
                    }
                    else
                    {
                        // try to load from DB (attach) - if not found, it will be null and left as-is (mapper throws earlier on missing)
                        var fromDb = _context.Set<QualificationDataModel>()
                            .FirstOrDefault(x => x.QualificationId == qdm.QualificationId);
                        if (fromDb != null)
                        {
                            _context.Entry(fromDb).State = EntityState.Unchanged;
                        }
                        else
                        {
                            // If still not found, attach the instance and mark unchanged to avoid insert attempts if it represents an existing DB row
                            _context.Attach(qdm).State = EntityState.Unchanged;
                        }
                    }
                }
                catch
                {
                    // best-effort attachment; if this fails, let SaveChanges surface the issue
                }
            }
        }

        var entry = _context.Set<PhysicalResourceModel>().Add(model);
        await _context.SaveChangesAsync();

        var saved = entry.Entity;

        // Reload the saved entity including qualifications to ensure EF populated navigation properties
        try
        {
            var reloaded = await _context.Set<PhysicalResourceModel>()
                .Include(m => m.Qualifications)
                .FirstOrDefaultAsync(m => m.Id == saved.Id);
            var domain = _mapper.ToDomain(reloaded ?? saved);

            // Resolve assigned dock if present in reloaded/saved
            try
            {
                var assignedName = (reloaded ?? saved).AssignedDockName;
                if (!string.IsNullOrWhiteSpace(assignedName))
                {
                    var dock = await _dockRepository.GetDockByNameAsync(DockName.Create(assignedName));
                    if (dock != null && domain != null) domain.AssignDock(dock);
                }
            }
            catch (Exception ex)
            {
                Debug.WriteLine(ex.Message);
            }

            return domain;
        }
        catch
        {
            var domain = _mapper.ToDomain(saved);
            try
            {
                var assignedName = saved.AssignedDockName;
                if (!string.IsNullOrWhiteSpace(assignedName) && domain != null)
                {
                    var dock = await _dockRepository.GetDockByNameAsync(DockName.Create(assignedName));
                    if (dock != null) domain.AssignDock(dock);
                }
            }
            catch (Exception ex)
            {
                Debug.WriteLine(ex.Message);
            }

            return domain;
        }
    }

    public async Task<PhysicalResource?> Update(string currentPhysicalResourceId, PhysicalResource physicalResource,
        List<string> errorMessages)
    {
        try
        {
            if (string.IsNullOrWhiteSpace(currentPhysicalResourceId))
            {
                errorMessages.Add("Invalid currentPhysicalResourceId");
                return null;
            }

            var model = await _context.Set<PhysicalResourceModel>()
                .FirstOrDefaultAsync(m => m.PhysicalResourceId == currentPhysicalResourceId);

            if (model == null)
            {
                errorMessages.Add("Not found");
                return null;
            }

            // Validate requested qualifications exist before mapping. If any are missing, return a clear error.
            try
            {
                var qlist = physicalResource.GetQualificationsList();
                if (qlist.Any())
                {
                    var desiredIds = qlist.Select(q => q.GetQualificationId()).Where(s => !string.IsNullOrWhiteSpace(s))
                        .ToHashSet(StringComparer.OrdinalIgnoreCase);
                    if (desiredIds.Any())
                    {
                        var found = await _context.Set<QualificationDataModel>()
                            .Where(q => desiredIds.Contains(q.QualificationId)).Select(q => q.QualificationId)
                            .ToListAsync();
                        var missing = desiredIds.Except(found, StringComparer.OrdinalIgnoreCase).ToList();
                        if (missing.Any())
                        {
                            errorMessages.AddRange(missing.Select(m => $"Qualification '{m}' does not exist"));
                            return null;
                        }
                    }
                }
            }
            catch
            {
                // If validation has unexpected failure, continue to mapping and let SaveChanges surface the issue
            }

            // Prevent changing the business identifier (PhysicalResourceId) during update.
            // We compare the incoming domain object's PhysicalResourceId VO (if present)
            // with the currentPhysicalResourceId parameter and reject the update if they differ.
            try
            {
                var incomingVo = physicalResource.GetPhysicalResourceId();
                var incomingValue = incomingVo.Value;
                if (!string.IsNullOrWhiteSpace(incomingValue) && !string.Equals(incomingValue,
                        currentPhysicalResourceId, StringComparison.Ordinal))
                {
                    errorMessages.Add("PhysicalResourceId cannot be changed.");
                    return null;
                }
            }
            catch
            {
                // If the domain object does not expose the VO as expected, ignore and proceed.
            }

            // Update model fields from domain object using mapper; mapper intentionally does not overwrite PhysicalResourceCode.
            // Pass a resolver to ensure mapper re-uses tracked QualificationDataModel instances when available.
            Func<string, QualificationDataModel?> resolver = qid =>
            {
                try
                {
                    var local = _context.Set<QualificationDataModel>().Local
                        .FirstOrDefault(x => x.QualificationId == qid);
                    if (local != null) return local;
                    return _context.Set<QualificationDataModel>().FirstOrDefault(x => x.QualificationId == qid);
                }
                catch
                {
                    return null;
                }
            };

            try
            {
                // Use mapper to construct a model from the domain object then copy fields into the tracked entity.
                var newModel = _mapper.ToModel(physicalResource, resolver);
                if (newModel != null)
                {
                    // Do not overwrite Id or PhysicalResourceId (business identifier)
                    model.Description = newModel.Description;
                    model.ResourceType = newModel.ResourceType;
                    model.Status = newModel.Status;
                    model.SetupSeconds = newModel.SetupSeconds;

                    model.CapacityKind = newModel.CapacityKind;
                    model.ContainersPerHour = newModel.ContainersPerHour;
                    model.ContainersPerTrip = newModel.ContainersPerTrip;
                    model.AverageSpeedKmph = newModel.AverageSpeedKmph;
                    model.GenericValue = newModel.GenericValue;

                    model.AssignedDockName = newModel.AssignedDockName;
                    model.AssignedStorageAreaId = newModel.AssignedStorageAreaId;

                    // Replace qualifications list (mapper ensures resolved/tracked instances are used when resolver is provided)
                    model.Qualifications = newModel.Qualifications;
                }
            }
            catch (InvalidOperationException ex)
            {
                // Mapper may throw when qualifications are missing; surface clear error messages to the caller
                errorMessages.Add(ex.Message);
                return null;
            }
            catch
            {
                // Let SaveChanges surface unexpected errors
            }


            // Ensure UpdatedAt is set for any update operation so DB record reflects the change time.
            model.UpdatedAt = DateTime.UtcNow;

            _context.Entry(model).State = EntityState.Modified;
            await _context.SaveChangesAsync();

            // Reload including qualifications to ensure mapper has full data
            try
            {
                var reloaded = await _context.Set<PhysicalResourceModel>()
                    .Include(m => m.Qualifications)
                    .FirstOrDefaultAsync(m => m.Id == model.Id);
                var domain = _mapper.ToDomain(reloaded ?? model);

                // Resolve assigned dock if present
                try
                {
                    var assignedName = (reloaded ?? model).AssignedDockName;
                    if (!string.IsNullOrWhiteSpace(assignedName) && domain != null)
                    {
                        var dock = await _dockRepository.GetDockByNameAsync(DockName.Create(assignedName));
                        if (dock != null) domain.AssignDock(dock);
                    }
                }
                catch (Exception ex)
                {
                    Debug.WriteLine(ex.Message);
                }

                return domain;
            }
            catch
            {
                var domain = _mapper.ToDomain(model);
                try
                {
                    var assignedName = model.AssignedDockName;
                    if (!string.IsNullOrWhiteSpace(assignedName) && domain != null)
                    {
                        var dock = await _dockRepository.GetDockByNameAsync(DockName.Create(assignedName));
                        if (dock != null) domain.AssignDock(dock);
                    }
                }
                catch (Exception ex)
                {
                    Debug.WriteLine(ex.Message);
                }

                return domain;
            }
        }
        catch (DbUpdateConcurrencyException)
        {
            if (!await PhysicalResourceExistsId(currentPhysicalResourceId))
            {
                errorMessages.Add("Not found");
                return null;
            }

            throw;
        }
    }

    public async Task<PhysicalResource?> Deactivate(PhysicalResource physicalResource)
    {
        // Implement status update if model contains a Status column.
        var id = physicalResource.Id;
        var model = await _context.Set<PhysicalResourceModel>().FirstOrDefaultAsync(m => m.Id == id);
        if (model == null) return null;

        model.Status = (int)Domain.Model.PhysicalResource.ValueObjects.PhysicalResourceStatus.Inactive;
        // Update UpdatedAt timestamp
        model.UpdatedAt = DateTime.UtcNow;

        _context.Entry(model).State = EntityState.Modified;
        await _context.SaveChangesAsync();

        var domain = _mapper.ToDomain(model);
        try
        {
            var assignedName = model.AssignedDockName;
            if (!string.IsNullOrWhiteSpace(assignedName) && domain != null)
            {
                var dock = await _dockRepository.GetDockByNameAsync(DockName.Create(assignedName));
                if (dock != null) domain.AssignDock(dock);
            }
        }
        catch (Exception ex)
        {
            Debug.WriteLine(ex.Message);
        }

        return domain;
    }

    public async Task<PhysicalResource?> Activate(PhysicalResource physicalResource)
    {
        var id = physicalResource.Id;
        var model = await _context.Set<PhysicalResourceModel>().FirstOrDefaultAsync(m => m.Id == id);
        if (model == null) return null;

        model.Status = (int)Domain.Model.PhysicalResource.ValueObjects.PhysicalResourceStatus.Active;
        // Update UpdatedAt timestamp
        model.UpdatedAt = DateTime.UtcNow;

        _context.Entry(model).State = EntityState.Modified;
        await _context.SaveChangesAsync();

        var domain = _mapper.ToDomain(model);
        try
        {
            var assignedName = model.AssignedDockName;
            if (!string.IsNullOrWhiteSpace(assignedName) && domain != null)
            {
                var dock = await _dock_repository_GetByNameSafe(assignedName);
                if (dock != null) domain.AssignDock(dock);
            }
        }
        catch (Exception ex)
        {
            Debug.WriteLine(ex.Message);
        }

        return domain;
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

    // Helper to safely get dock by name without throwing on invalid format
    private async Task<Dock?> _dock_repository_GetByNameSafe(string? maybeName)
    {
        if (string.IsNullOrWhiteSpace(maybeName)) return null;
        try
        {
            return await _dockRepository.GetDockByNameAsync(DockName.Create(maybeName));
        }
        catch (Exception ex)
        {
            Debug.WriteLine(ex.Message);
            return null;
        }
    }
}

