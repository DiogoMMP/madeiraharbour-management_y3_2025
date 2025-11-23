using DataModel.Mapper;
using Domain.Model.PhysicalResource.Entities;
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
    private readonly StorageAreaMapper _storageAreaMapper;

    public PhysicalResourceRepository(DbContext context, PhysicalResourceMapper mapper, IDockRepository dockRepository,
        StorageAreaMapper storageAreaMapper)
        : base(context)
    {
        _mapper = mapper;
        _dockRepository = dockRepository;
        _storageAreaMapper = storageAreaMapper;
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
                Dock? dock = null;
                if (m.AssignedDockId.HasValue)
                {
                    dock = await _dockRepository.GetDockByInternalIdAsync(m.AssignedDockId.Value);
                }
                if (dock == null && !string.IsNullOrWhiteSpace(m.AssignedDockName))
                {
                    dock = await _dockRepository.GetDockByNameAsync(DockName.Create(m.AssignedDockName));
                }

                if (dock != null)
                {
                    var domain = domains.FirstOrDefault(d => d.Id == m.Id);
                    if (domain != null) domain.AssignDock(dock);
                }
            }
            catch (Exception ex)
            {
                Debug.WriteLine(ex.Message);
            }
        }

        // Resolve assigned storage areas (load StorageAreaModel by Id and map to domain)
        await ResolveAssignedStorageAreas(models, domains);

        return domains;
    }

    public async Task<PhysicalResource?> GetPhysicalResourceByIdAsync(string physicalResourceId)
    {
        // Treat the string identifier as the business code (PhysicalResourceCode) rather than numeric DB id.
        if (string.IsNullOrWhiteSpace(physicalResourceId)) return null;

        // Normalize search to avoid mismatch due to casing or surrounding whitespace.
        var normalized = physicalResourceId.Trim().ToLowerInvariant();
        var model = await _context.Set<PhysicalResourceModel>().Include(m => m.Qualifications)
            .FirstOrDefaultAsync(m => m.PhysicalResourceId != null && m.PhysicalResourceId.ToLower() == normalized);

        // Fallback: if not found by business code, allow callers to pass the numeric persistence id (as string).
        if (model == null && long.TryParse(physicalResourceId, out var numericId))
        {
            model = await _context.Set<PhysicalResourceModel>().Include(m => m.Qualifications)
                .FirstOrDefaultAsync(m => m.Id == numericId);
        }

        var domain = _mapper.ToDomain(model);

        // Resolve assigned dock if present: prefer numeric FK, fall back to name
        if (domain != null && model != null)
        {
            try
            {
                Dock? dock = null;
                if (model.AssignedDockId.HasValue)
                {
                    dock = await _dockRepository.GetDockByInternalIdAsync(model.AssignedDockId.Value);
                }
                if (dock == null && !string.IsNullOrWhiteSpace(model.AssignedDockName))
                {
                    dock = await _dockRepository.GetDockByNameAsync(DockName.Create(model.AssignedDockName));
                }

                if (dock != null) domain.AssignDock(dock);
            }
            catch (Exception ex)
            {
                Debug.WriteLine(ex.Message);
            }
        }

        // Resolve assigned storage area if present
        if (domain != null && model != null && model.AssignedStorageAreaId.HasValue)
        {
            try
            {
                var saModel = await _context.Set<StorageAreaModel>()
                    .Include(s => s.Containers)
                    .FirstOrDefaultAsync(s => s.Id == model.AssignedStorageAreaId.Value);
                if (saModel != null)
                {
                    var sa = _storageAreaMapper.ToDomain(saModel);
                    if (sa != null) domain.AssignStorageArea(sa);
                }
            }
            catch (Exception ex)
            {
                Debug.WriteLine(ex.Message);
            }
        }

        return domain;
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

        // Resolve assigned dock for these models: try by name (API lookup by name) and assign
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

        await ResolveAssignedStorageAreas(models, domains);

        return domains;
    }

    public async Task<IEnumerable<PhysicalResource>> GetPhysicalResourcesByAssignedStorageAreaAsync(long storageAreaId)
    {
        var models = await _context.Set<PhysicalResourceModel>()
            .Include(m => m.Qualifications)
            .Where(m => m.AssignedStorageAreaId.HasValue && m.AssignedStorageAreaId.Value == storageAreaId)
            .ToListAsync();

        var domains = _mapper.ToDomain(models).ToList();

        // Resolve assigned docks for returned items (prefer AssignedDockId then AssignedDockName)
        foreach (var m in models)
        {
            try
            {
                Dock? dock = null;
                if (m.AssignedDockId.HasValue)
                {
                    dock = await _dockRepository.GetDockByInternalIdAsync(m.AssignedDockId.Value);
                }
                if (dock == null && !string.IsNullOrWhiteSpace(m.AssignedDockName))
                {
                    dock = await _dockRepository.GetDockByNameAsync(DockName.Create(m.AssignedDockName));
                }

                if (dock != null)
                {
                    var domain = domains.FirstOrDefault(d => d.Id == m.Id);
                    if (domain != null) domain.AssignDock(dock);
                }
            }
            catch (Exception ex)
            {
                Debug.WriteLine(ex.Message);
            }
        }

        await ResolveAssignedStorageAreas(models, domains);

        return domains;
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

        // Defensive: ensure AssignedDockName persisted even if mapper didn't populate it (mapper may skip when domain lacks resolved Dock instance)
        try
        {
            if (string.IsNullOrWhiteSpace(model.AssignedDockName))
            {
                var domainDock = physicalResource.GetAssignedDock();
                if (domainDock != null)
                {
                    model.AssignedDockName = domainDock.GetDockName().Value;
                }
            }
        }
        catch
        {
            // best-effort only
        }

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

        // Debug: log assigned dock name and storage area id before saving
        try
        {
            Console.WriteLine($"[PhysicalResourceRepository.Add] Saving model Id={{0}} PhysicalResourceId={{1}} AssignedDockName='{{2}}' AssignedStorageAreaId={{3}}",
                model.Id, model.PhysicalResourceId, model.AssignedDockName, model.AssignedStorageAreaId);
        }
        catch { }

        await _context.SaveChangesAsync();

        var saved = entry.Entity;

        // Reload the saved entity including qualifications to ensure EF populated navigation properties
        try
        {
            var reloaded = await _context.Set<PhysicalResourceModel>()
                .Include(m => m.Qualifications)
                .FirstOrDefaultAsync(m => m.Id == saved.Id);
            var domain = _mapper.ToDomain(reloaded ?? saved);

            // Resolve assigned dock if present in reloaded/saved (prefer numeric FK)
            try
            {
                var assignedId = (reloaded ?? saved).AssignedDockId;
                Dock? dock = null;
                if (assignedId.HasValue)
                {
                    dock = await _dockRepository.GetDockByInternalIdAsync(assignedId.Value);
                }
                if (dock == null)
                {
                    var assignedName = (reloaded ?? saved).AssignedDockName;
                    if (!string.IsNullOrWhiteSpace(assignedName))
                    {
                        dock = await _dockRepository.GetDockByNameAsync(DockName.Create(assignedName));
                    }
                }

                if (dock != null && domain != null) domain.AssignDock(dock);
            }
            catch (Exception ex)
            {
                Debug.WriteLine(ex.Message);
            }

            // Resolve assigned storage area for saved/reloaded record
            try
            {
                var assignedSaId = (reloaded ?? saved).AssignedStorageAreaId;
                if (assignedSaId.HasValue && domain != null)
                {
                    var saModel = await _context.Set<StorageAreaModel>().Include(s => s.Containers)
                        .FirstOrDefaultAsync(s => s.Id == assignedSaId.Value);
                    if (saModel != null)
                    {
                        var sa = _storageAreaMapper.ToDomain(saModel);
                        if (sa != null) domain.AssignStorageArea(sa);
                    }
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
                Dock? dock = null;
                if (saved.AssignedDockId.HasValue)
                {
                    dock = await _dockRepository.GetDockByInternalIdAsync(saved.AssignedDockId.Value);
                }
                if (dock == null && !string.IsNullOrWhiteSpace(saved.AssignedDockName))
                {
                    dock = await _dockRepository.GetDockByNameAsync(DockName.Create(saved.AssignedDockName));
                }

                if (dock != null && domain != null) domain.AssignDock(dock);
            }
            catch (Exception ex)
            {
                Debug.WriteLine(ex.Message);
            }

            // Resolve assigned storage area for saved entity
            try
            {
                if (saved.AssignedStorageAreaId.HasValue && domain != null)
                {
                    var saModel = await _context.Set<StorageAreaModel>().Include(s => s.Containers)
                        .FirstOrDefaultAsync(s => s.Id == saved.AssignedStorageAreaId.Value);
                    if (saModel != null)
                    {
                        var sa = _storageAreaMapper.ToDomain(saModel);
                        if (sa != null) domain.AssignStorageArea(sa);
                    }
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
                .FirstOrDefaultAsync(m =>
                    m.PhysicalResourceId != null &&
                    m.PhysicalResourceId.ToLower() == currentPhysicalResourceId.Trim().ToLower());

            if (model == null)
            {
                errorMessages.Add("Not found");
                return null;
            }

            // Validate requested qualifications exist before mapping. If any are missing, return a clear error.
            try
            {
                var qlist = physicalResource.GetQualificationsList();
                if (qlist != null && qlist.Any())
                {
                    var desiredIds = qlist.Select(q => q.GetQualificationId())
                        .Where(s => !string.IsNullOrWhiteSpace(s))
                        .ToHashSet(StringComparer.OrdinalIgnoreCase);

                    if (desiredIds.Any())
                    {
                        var found = await _context.Set<QualificationDataModel>()
                            .Where(q => desiredIds.Contains(q.QualificationId))
                            .Select(q => q.QualificationId)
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
                // Allow case-insensitive comparison to avoid rejecting updates that differ only by casing.
                if (!string.IsNullOrWhiteSpace(incomingValue) && !string.Equals(incomingValue,
                        currentPhysicalResourceId, StringComparison.OrdinalIgnoreCase))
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

                    // Persist assigned dock name and numeric FK; prefer mapper value otherwise fall back to domain's assigned dock
                    if (!string.IsNullOrWhiteSpace(newModel.AssignedDockName))
                    {
                        model.AssignedDockName = newModel.AssignedDockName;
                        model.AssignedDockId = newModel.AssignedDockId;
                    }
                    else
                    {
                        var domainDock = physicalResource.GetAssignedDock();
                        if (domainDock != null)
                        {
                            model.AssignedDockName = domainDock.GetDockName().Value;
                            model.AssignedDockId = domainDock.Id;
                        }
                        else
                        {
                            model.AssignedDockName = null;
                            model.AssignedDockId = null;
                        }
                    }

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

            // Debug: log assigned dock name before update SaveChanges
            try
            {
                Console.WriteLine($"[PhysicalResourceRepository.Update] Updating model Id={{0}} PhysicalResourceId={{1}} AssignedDockName='{{2}}' AssignedStorageAreaId={{3}}",
                    model.Id, model.PhysicalResourceId, model.AssignedDockName, model.AssignedStorageAreaId);
            }
            catch { }

            await _context.SaveChangesAsync();

            // Reload including qualifications to ensure mapper has full data
            try
            {
                var reloaded = await _context.Set<PhysicalResourceModel>()
                    .Include(m => m.Qualifications)
                    .FirstOrDefaultAsync(m => m.Id == model.Id);
                var domain = _mapper.ToDomain(reloaded ?? model);

                if (domain == null)
                {
                    // If mapping failed, return null to indicate problem
                    return null;
                }

                // Resolve assigned dock if present
                try
                {
                    var assignedId = (reloaded ?? model).AssignedDockId;
                    Dock? dock = null;
                    if (assignedId.HasValue)
                    {
                        dock = await _dockRepository.GetDockByInternalIdAsync(assignedId.Value);
                    }
                    if (dock == null)
                    {
                        var assignedName = (reloaded ?? model).AssignedDockName;
                        if (!string.IsNullOrWhiteSpace(assignedName))
                        {
                            dock = await _dockRepository.GetDockByNameAsync(DockName.Create(assignedName));
                        }
                    }

                    if (dock != null) domain.AssignDock(dock);
                }
                catch (Exception ex)
                {
                    Debug.WriteLine(ex.Message);
                }

                // Resolve assigned storage area
                try
                {
                    var assignedSaId = (reloaded ?? model).AssignedStorageAreaId;
                    if (assignedSaId.HasValue)
                    {
                        var saModel = await _context.Set<StorageAreaModel>().Include(s => s.Containers)
                            .FirstOrDefaultAsync(s => s.Id == assignedSaId.Value);
                        if (saModel != null)
                        {
                            var sa = _storageAreaMapper.ToDomain(saModel);
                            if (sa != null) domain.AssignStorageArea(sa);
                        }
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
                    Dock? dock = null;
                    if (model.AssignedDockId.HasValue)
                    {
                        dock = await _dockRepository.GetDockByInternalIdAsync(model.AssignedDockId.Value);
                    }
                    if (dock == null && !string.IsNullOrWhiteSpace(model.AssignedDockName))
                    {
                        dock = await _dockRepository.GetDockByNameAsync(DockName.Create(model.AssignedDockName));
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

    public async Task<bool> PhysicalResourceExistsCode(string code)
    {
        if (string.IsNullOrWhiteSpace(code)) return false;
        var normalized = code.Trim().ToLowerInvariant();
        return await _context.Set<PhysicalResourceModel>()
            .AnyAsync(e => e.PhysicalResourceId != null && e.PhysicalResourceId.ToLower() == normalized);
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

// Helper: resolve storage area domains for a batch of models/domains
    private async Task ResolveAssignedStorageAreas(List<PhysicalResourceModel> models, List<PhysicalResource> domains)
    {
        if (models == null || domains == null) return;

        foreach (var m in models)
        {
            if (m.AssignedStorageAreaId.HasValue)
            {
                try
                {
                    var saModel = await _context.Set<StorageAreaModel>().Include(s => s.Containers)
                        .FirstOrDefaultAsync(s => s.Id == m.AssignedStorageAreaId.Value);
                    if (saModel != null)
                    {
                        var sa = _storageAreaMapper.ToDomain(saModel);
                        if (sa != null)
                        {
                            var domain = domains.FirstOrDefault(d => d.Id == m.Id);
                            if (domain != null) domain.AssignStorageArea(sa);
                        }
                    }
                }
                catch (Exception ex)
                {
                    Debug.WriteLine(ex.Message);
                }
            }
        }
    }
    public async Task<bool> PhysicalResourceExistsId(string physicalResourceId)
    {
        if (string.IsNullOrWhiteSpace(physicalResourceId)) return false;
        var normalized = physicalResourceId.Trim().ToLowerInvariant();
        return await _context.Set<PhysicalResourceModel>()
            .AnyAsync(e => e.PhysicalResourceId != null && e.PhysicalResourceId.ToLower() == normalized);
    }
    
    public async Task<IEnumerable<PhysicalResource>> GetCranesByAssignedDockAsync(string dockId)
    {
        if (string.IsNullOrWhiteSpace(dockId)) return Enumerable.Empty<PhysicalResource>();

        List<PhysicalResourceModel> models = new List<PhysicalResourceModel>();

        // Try to interpret dockId as numeric internal id
        if (long.TryParse(dockId, out var internalId))
        {
            models = await _context.Set<PhysicalResourceModel>()
                .Include(m => m.Qualifications)
                .Where(m => m.AssignedDockId.HasValue && m.AssignedDockId.Value == internalId)
                .ToListAsync();
        }

        // If no results by numeric id, try to interpret as DockId value object (business id) and resolve dock name
        if (!models.Any())
        {
            try
            {
                // If dockId is a DockId-like business id (string), try to resolve dock by DockId VO; the dock repository may expose such lookup
                var dockVo = Domain.Model.Dock.ValueObjects.DockId.Create(dockId);
                var dockById = await _dockRepository.GetDockByDockIdAsync(dockVo);
                if (dockById != null)
                {
                    // Try to match either AssignedDockId (internal FK) or AssignedDockName
                    if (dockById.Id != 0)
                    {
                        models = await _context.Set<PhysicalResourceModel>()
                            .Include(m => m.Qualifications)
                            .Where(m => (m.AssignedDockId.HasValue && m.AssignedDockId.Value == dockById.Id)
                                        || (!string.IsNullOrWhiteSpace(m.AssignedDockName) && m.AssignedDockName == dockById.GetDockName().Value))
                            .ToListAsync();
                    }
                    else
                    {
                        // fall back to matching by name only
                        var name = dockById.GetDockName().Value;
                        models = await _context.Set<PhysicalResourceModel>()
                            .Include(m => m.Qualifications)
                            .Where(m => !string.IsNullOrWhiteSpace(m.AssignedDockName) && m.AssignedDockName == name)
                            .ToListAsync();
                    }
                }
                else
                {
                    // if unable to resolve via DockId VO, treat dockId as literal name
                    models = await _context.Set<PhysicalResourceModel>()
                        .Include(m => m.Qualifications)
                        .Where(m => !string.IsNullOrWhiteSpace(m.AssignedDockName) && m.AssignedDockName == dockId)
                        .ToListAsync();
                }
            }
            catch
            {
                // If DockId.Create throws or repo fails, treat provided dockId as dock name
                models = await _context.Set<PhysicalResourceModel>()
                    .Include(m => m.Qualifications)
                    .Where(m => !string.IsNullOrWhiteSpace(m.AssignedDockName) && m.AssignedDockName == dockId)
                    .ToListAsync();
            }
        }

        if (!models.Any()) return Enumerable.Empty<PhysicalResource>();

        var domains = _mapper.ToDomain(models).ToList();

        // Resolve assigned dock for these models (prefer AssignedDockId then AssignedDockName)
        foreach (var m in models)
        {
            try
            {
                Dock? dock = null;
                if (m.AssignedDockId.HasValue)
                {
                    dock = await _dockRepository.GetDockByInternalIdAsync(m.AssignedDockId.Value);
                }
                if (dock == null && !string.IsNullOrWhiteSpace(m.AssignedDockName))
                {
                    dock = await _dock_repository_GetByNameSafe(m.AssignedDockName);
                }

                if (dock != null)
                {
                    var domain = domains.FirstOrDefault(d => d.Id == m.Id);
                    if (domain != null) domain.AssignDock(dock);
                }
            }
            catch (Exception ex)
            {
                Debug.WriteLine(ex.Message);
            }
        }

        await ResolveAssignedStorageAreas(models, domains);

        // Filter only crane resource types (FixedCrane or MobileCrane)
        var craneDomains = domains.Where(d => d.GetResourceType() == Domain.Model.PhysicalResource.ValueObjects.PhysicalResourceType.FixedCrane
                                               || d.GetResourceType() == Domain.Model.PhysicalResource.ValueObjects.PhysicalResourceType.MobileCrane)
                                  .ToList();

        return craneDomains;
    }
}
