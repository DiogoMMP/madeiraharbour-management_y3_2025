using DataModel.Mapper;
using DataModel.Model;
using Domain.Model.ShippingAgentRepresentative.ValueObjects;
using Domain.Model.Vessel.ValueObjects;
using Domain.Model.VesselVisitNotification.Entities;
using Domain.Model.VesselVisitNotification.ValueObjects;
using Domain.Repository;
using Microsoft.EntityFrameworkCore;

namespace DataModel.Repository;

/// <summary>
/// Repository for managing VesselVisitNotification entities.
/// </summary>
public class VesselVisitNotificationRepository : GenericRepository<VesselVisitNotification>,
    IVesselVisitNotificationRepository
{
    /// <summary>
    /// Mapper for converting between VesselVisitNotification domain entities and data models.
    /// </summary>
    private readonly VesselVisitNotificationMapper _vvnMapper;

    /// <summary>
    /// Initializes a new instance of the <see cref="VesselVisitNotificationRepository"/> class.
    /// </summary>
    /// <param name="context">The database context.</param>
    /// <param name="mapper">The mapper for VesselVisitNotification entities.</param>
    public VesselVisitNotificationRepository(DbContext context, VesselVisitNotificationMapper mapper) : base(context)
    {
        _vvnMapper = mapper;
    }

    /// <summary>
    /// Retrieves all VesselVisitNotifications from the database.
    /// </summary>
    /// <returns>A collection of <see cref="VesselVisitNotification"/> entities.</returns>
    public async Task<IEnumerable<VesselVisitNotification>> GetAllAsync()
    {
        try
        {
            // Ensure related entities are eager-loaded so mapper receives the complete data
            var vvnDataModels = await _context.Set<VesselVisitNotificationModel>()
                .Include(d => d.Vessel).ThenInclude(v => v.VesselType)
                .Include(d => d.Vessel).ThenInclude(v => v.Dock)
                .Include(d => d.Vessel).ThenInclude(v => v.ShippingAgent)
                .Include(d => d.CrewManifest).ThenInclude(cm => cm.CrewMembers)
                .Include(d => d.CargoManifest).ThenInclude(cm => cm.Containers)
                .Include(d => d.PortAuthorityOfficer)
                .Include(d => d.ShippingAgentRepresentative).ThenInclude(r => r.ShippingAgent)
                .Include(d => d.AssignedDock)
                .ToListAsync();

            // Ensure ShippingAgent navigation is set even if EF didn't populate it (robustness for mixed schemas)
            await EnsureShippingAgentsLoaded(vvnDataModels);

            return _vvnMapper.ToDomain(vvnDataModels);
        }
        catch (Exception e)
        {
            Console.WriteLine(e);
            throw;
        }
    }

    /// <summary>
    /// Retrieves a VesselVisitNotification by its unique identifier.
    /// </summary>
    /// <param name="id">The unique identifier of the VesselVisitNotification.</param>
    /// <returns>The <see cref="VesselVisitNotification"/> entity if found; otherwise, null.</returns>
    public async Task<VesselVisitNotification?> GetByNotificationIdAsync(VesselVisitNotificationId id)
    {
        var vvnDataModel = await _context.Set<VesselVisitNotificationModel>()
            .Include(d => d.Vessel).ThenInclude(v => v.VesselType)
            .Include(d => d.Vessel).ThenInclude(v => v.Dock)
            .Include(d => d.Vessel).ThenInclude(v => v.ShippingAgent)
            .Include(d => d.CrewManifest).ThenInclude(cm => cm.CrewMembers)
            .Include(d => d.CargoManifest).ThenInclude(cm => cm.Containers)
            .Include(d => d.PortAuthorityOfficer)
            .Include(d => d.ShippingAgentRepresentative).ThenInclude(r => r.ShippingAgent)
            .Include(d => d.AssignedDock)
            .FirstOrDefaultAsync(vvn => vvn.VesselVisitNotificationId == id.Value);

        if (vvnDataModel == null)
            return null;

        await EnsureShippingAgentLoaded(vvnDataModel);

        return _vvnMapper.ToDomain(vvnDataModel);
    }

    /// <summary>
    /// Retrieves VesselVisitNotifications by vessel IMO.
    /// </summary>
    /// <param name="vesselImo">The IMO of the vessel.</param>
    /// <returns>A collection of <see cref="VesselVisitNotification"/> entities.</returns>
    public async Task<IEnumerable<VesselVisitNotification>> GetByVesselAsync(IMO vesselImo)
    {
        var vvnDataModels = await _context.Set<VesselVisitNotificationModel>()
            .Include(d => d.Vessel).ThenInclude(v => v.VesselType)
            .Include(d => d.Vessel).ThenInclude(v => v.Dock)
            .Include(d => d.Vessel).ThenInclude(v => v.ShippingAgent)
            .Include(d => d.CrewManifest).ThenInclude(cm => cm.CrewMembers)
            .Include(d => d.CargoManifest).ThenInclude(cm => cm.Containers)
            .Include(d => d.PortAuthorityOfficer)
            .Include(d => d.ShippingAgentRepresentative).ThenInclude(r => r.ShippingAgent)
            .Include(d => d.AssignedDock)
            .Where(vvn => vvn.Vessel.IMO == vesselImo.Value)
            .ToListAsync();

        await EnsureShippingAgentsLoaded(vvnDataModels);

        if (vvnDataModels == null || !vvnDataModels.Any())
            return Enumerable.Empty<VesselVisitNotification>();

        return _vvnMapper.ToDomain(vvnDataModels);
    }

    /// <summary>
    /// Retrieves VesselVisitNotifications by shipping agent representative.
    /// </summary>
    /// <param name="representativeId">The identifier of the shipping agent representative.</param>
    /// <returns>A collection of <see cref="VesselVisitNotification"/> entities.</returns>
    public async Task<IEnumerable<VesselVisitNotification>> GetByRepresentativeAsync(
        ShippingAgentRepresentativeId representativeId)
    {
        var vvnDataModels = await _context.Set<VesselVisitNotificationModel>()
            .Include(d => d.Vessel).ThenInclude(v => v.VesselType)
            .Include(d => d.Vessel).ThenInclude(v => v.Dock)
            .Include(d => d.Vessel).ThenInclude(v => v.ShippingAgent)
            .Include(d => d.CrewManifest).ThenInclude(cm => cm.CrewMembers)
            .Include(d => d.CargoManifest).ThenInclude(cm => cm.Containers)
            .Include(d => d.PortAuthorityOfficer)
            .Include(d => d.ShippingAgentRepresentative).ThenInclude(r => r.ShippingAgent)
            .Include(d => d.AssignedDock)
            .Where(vvn => vvn.ShippingAgentRepresentative.ShippingAgentRepresentativeId == representativeId.Value)
            .ToListAsync();

        await EnsureShippingAgentsLoaded(vvnDataModels);

        if (vvnDataModels == null || !vvnDataModels.Any())
            return Enumerable.Empty<VesselVisitNotification>();

        return _vvnMapper.ToDomain(vvnDataModels);
    }

    /// <summary>
    /// Retrieves VesselVisitNotifications by their status.
    /// </summary>
    /// <param name="status">The status of the VesselVisitNotifications to retrieve.</param>
    /// <returns>A collection of <see cref="VesselVisitNotification"/> entities.</returns>
    public async Task<IEnumerable<VesselVisitNotification>> GetByStatusAsync(VVNStatus status)
    {
        var vvnDataModels = await _context.Set<VesselVisitNotificationModel>()
            .Include(d => d.Vessel).ThenInclude(v => v.VesselType)
            .Include(d => d.Vessel).ThenInclude(v => v.Dock)
            .Include(d => d.Vessel).ThenInclude(v => v.ShippingAgent)
            .Include(d => d.CrewManifest).ThenInclude(cm => cm.CrewMembers)
            .Include(d => d.CargoManifest).ThenInclude(cm => cm.Containers)
            .Include(d => d.PortAuthorityOfficer)
            .Include(d => d.ShippingAgentRepresentative).ThenInclude(r => r.ShippingAgent)
            .Include(d => d.AssignedDock)
            .Where(vvn => vvn.VVNStatus == status.ToString())
            .ToListAsync();

        await EnsureShippingAgentsLoaded(vvnDataModels);

        if (vvnDataModels == null || !vvnDataModels.Any())
            return Enumerable.Empty<VesselVisitNotification>();

        return _vvnMapper.ToDomain(vvnDataModels);
    }

    /// <summary>
    /// Retrieves VesselVisitNotifications submitted within a specified date range.
    /// </summary>
    /// <param name="start">The start date of the range.</param>
    /// <param name="end">The end date of the range.</param>
    /// <returns>A collection of <see cref="VesselVisitNotification"/> entities.</returns>
    public async Task<IEnumerable<VesselVisitNotification>> GetBySubmissionDateRangeAsync(DateTime start, DateTime end)
    {
        // EF cannot translate our ConvertToDateTime helper into SQL, so load relevant models and filter in-memory.
        var vvnDataModels = await _context.Set<VesselVisitNotificationModel>()
            .Include(d => d.Vessel).ThenInclude(v => v.VesselType)
            .Include(d => d.Vessel).ThenInclude(v => v.Dock)
            .Include(d => d.Vessel).ThenInclude(v => v.ShippingAgent)
            .Include(d => d.CrewManifest).ThenInclude(cm => cm.CrewMembers)
            .Include(d => d.CargoManifest).ThenInclude(cm => cm.Containers)
            .Include(d => d.PortAuthorityOfficer)
            .Include(d => d.ShippingAgentRepresentative).ThenInclude(r => r.ShippingAgent)
            .Include(d => d.AssignedDock)
            .ToListAsync();

        await EnsureShippingAgentsLoaded(vvnDataModels);

        var filtered = vvnDataModels
            .Where(vvn =>
            {
                var dt = ConvertToDateTime(vvn.DateArrival);
                return dt >= start && dt <= end;
            })
            .ToList();

        if (vvnDataModels == null || !vvnDataModels.Any())
            return Enumerable.Empty<VesselVisitNotification>();

        return _vvnMapper.ToDomain(filtered);
    }

    /// <summary>
    /// Helper method to convert DateModel to DateTime.
    /// </summary>  
    private DateTime ConvertToDateTime(DateModel dateModel)
    {
        return new DateTime(dateModel.Year, dateModel.Month, dateModel.Day);
    }

    /// <summary>
    /// Registers a new VesselVisitNotification in the database.
    /// </summary>
    /// <param name="notification">The VesselVisitNotification entity to register.</param>
    /// <returns>The registered <see cref="VesselVisitNotification"/> entity.</returns>
    public async Task<VesselVisitNotification> Register(VesselVisitNotification notification)
    {
        VesselVisitNotificationModel vvnModel = _vvnMapper.ToDataModel(notification);

        // Resolve nested models to avoid attaching duplicate instances with same key
        // 1) Vessel
        if (vvnModel.Vessel != null)
        {
            var vm = vvnModel.Vessel;
            // try local tracked first
            var existingVessel = _context.Set<VesselModel>().Local.FirstOrDefault(x => x.Id == vm.Id);
            if (existingVessel == null)
                existingVessel = await _context.Set<VesselModel>()
                    .FirstOrDefaultAsync(x => x.Id == vm.Id || x.IMO == vm.IMO);

            if (existingVessel != null)
            {
                vvnModel.Vessel = existingVessel;
            }
            else
            {
                // Attach vessel model as Unchanged if it has an Id (assume existing), otherwise let EF add it
                if (vm.Id != 0)
                    _context.Attach(vm).State = EntityState.Unchanged;
            }
        }

        // 2) ShippingAgentRepresentative and nested ShippingAgent
        if (vvnModel.ShippingAgentRepresentative != null)
        {
            var rep = vvnModel.ShippingAgentRepresentative;

            if (rep.ShippingAgent != null)
            {
                var sa = rep.ShippingAgent;
                var existingAgent = _context.Set<ShippingAgentModel>().Local.FirstOrDefault(x => x.Id == sa.Id) ??
                                    await _context.Set<ShippingAgentModel>().FirstOrDefaultAsync(x =>
                                        x.Id == sa.Id || x.ShippingAgentId == sa.ShippingAgentId);
                if (existingAgent != null)
                    rep.ShippingAgent = existingAgent;
                else if (sa.Id != 0)
                    _context.Attach(sa).State = EntityState.Unchanged;
            }

            var existingRep =
                _context.Set<ShippingAgentRepresentativeModel>().Local.FirstOrDefault(x => x.Id == rep.Id) ??
                await _context.Set<ShippingAgentRepresentativeModel>().FirstOrDefaultAsync(x =>
                    x.Id == rep.Id || x.ShippingAgentRepresentativeId == rep.ShippingAgentRepresentativeId);
            if (existingRep != null)
                vvnModel.ShippingAgentRepresentative = existingRep;
            else if (rep.Id != 0)
                _context.Attach(rep).State = EntityState.Unchanged;
        }

        // 3) PortAuthorityOfficer
        if (vvnModel.PortAuthorityOfficer != null)
        {
            var pa = vvnModel.PortAuthorityOfficer;
            var existingPa = _context.Set<PortAuthorityOfficerModel>().Local.FirstOrDefault(x => x.Id == pa.Id) ??
                             await _context.Set<PortAuthorityOfficerModel>().FirstOrDefaultAsync(x =>
                                 x.Id == pa.Id || x.PortAuthorityOfficerId == pa.PortAuthorityOfficerId);
            if (existingPa != null)
                vvnModel.PortAuthorityOfficer = existingPa;
            else if (pa.Id != 0)
                _context.Attach(pa).State = EntityState.Unchanged;
        }

        // Add the VVN model (dependent manifests without pre-existing ids are fine)
        var entry = _context.Set<VesselVisitNotificationModel>().Add(vvnModel);
        await _context.SaveChangesAsync();

        // Return domain mapped from the saved entity (reload to include navigations)
        var saved = entry.Entity;
        var reloaded = await _context.Set<VesselVisitNotificationModel>()
            .Include(d => d.Vessel).ThenInclude(v => v.VesselType)
            .Include(d => d.Vessel).ThenInclude(v => v.Dock)
            .Include(d => d.Vessel).ThenInclude(v => v.ShippingAgent)
            .Include(d => d.CrewManifest).ThenInclude(cm => cm.CrewMembers)
            .Include(d => d.CargoManifest).ThenInclude(cm => cm.Containers)
            .Include(d => d.PortAuthorityOfficer)
            .Include(d => d.ShippingAgentRepresentative).ThenInclude(r => r.ShippingAgent)
            .Include(d => d.AssignedDock)
            .FirstOrDefaultAsync(v => v.Id == saved.Id);

        if (reloaded != null)
            await EnsureShippingAgentLoaded(reloaded);

        return _vvnMapper.ToDomain(reloaded ?? saved)!;
    }

    /// <summary>
    /// Updates an existing VesselVisitNotification in the database.
    /// </summary>
    /// <param name="id">The unique identifier of the VesselVisitNotification to update.</param>
    /// <param name="notification">The VesselVisitNotification entity with updated values.</param>
    /// <param name="errorMessages">A list to collect error messages during the update process.</param>
    /// <returns>The updated <see cref="VesselVisitNotification"/> entity if successful; otherwise, null.</returns>
    public async Task<VesselVisitNotification?> Update(VesselVisitNotificationId id,
        VesselVisitNotification notification, List<string> errorMessages)
    {
        if (string.IsNullOrWhiteSpace(id.Value))
        {
            errorMessages.Add("Invalid VesselVisitNotificationId");
            return null;
        }

        VesselVisitNotificationModel? vvnDataModel = await _context.Set<VesselVisitNotificationModel>()
            .Include(d => d.Vessel).ThenInclude(v => v.VesselType)
            .Include(d => d.Vessel).ThenInclude(v => v.Dock)
            .Include(d => d.Vessel).ThenInclude(v => v.ShippingAgent)
            .Include(d => d.CrewManifest).ThenInclude(cm => cm.CrewMembers)
            .Include(d => d.CargoManifest).ThenInclude(cm => cm.Containers)
            .Include(d => d.PortAuthorityOfficer)
            .Include(d => d.ShippingAgentRepresentative).ThenInclude(r => r.ShippingAgent)
            .Include(d => d.AssignedDock)
            .FirstOrDefaultAsync(vvn => vvn.VesselVisitNotificationId == id.Value);

        if (vvnDataModel == null)
        {
            errorMessages.Add("Not found");
            return null;
        }

        // Map the incoming domain object to a data model and copy values into the tracked entity.
        var updatedModel = _vvnMapper.ToDataModel(notification);

        // Copy scalar and nested navigation properties. Keep the existing Id and VesselVisitNotificationId.
        vvnDataModel.VVNStatus = updatedModel.VVNStatus;
        vvnDataModel.Reason = updatedModel.Reason;
        vvnDataModel.Decisions = updatedModel.Decisions;
        vvnDataModel.DateArrival = updatedModel.DateArrival;
        vvnDataModel.DateDeparture = updatedModel.DateDeparture;

        // Vessel: reuse tracked or DB instance if possible to avoid duplicate tracking
        if (updatedModel.Vessel != null)
        {
            var vm = updatedModel.Vessel;
            var existingVessel = _context.Set<VesselModel>().Local.FirstOrDefault(x => x.Id == vm.Id) ??
                                 await _context.Set<VesselModel>()
                                     .FirstOrDefaultAsync(x => x.Id == vm.Id || x.IMO == vm.IMO);
            if (existingVessel != null)
                vvnDataModel.Vessel = existingVessel;
            else
            {
                if (vm.Id != 0) _context.Attach(vm).State = EntityState.Unchanged;
                vvnDataModel.Vessel = vm;
            }
        }

        // CrewManifest: update fields in-place to preserve FK relationship
        if (updatedModel.CrewManifest != null)
        {
            if (vvnDataModel.CrewManifest == null)
            {
                vvnDataModel.CrewManifest = updatedModel.CrewManifest;
            }
            else
            {
                // Update crew members collection in-place: replace by new list (crew members are value-like, can be re-created)
                vvnDataModel.CrewManifest.CrewMembers.Clear();
                foreach (var cm in updatedModel.CrewManifest.CrewMembers)
                {
                    vvnDataModel.CrewManifest.CrewMembers.Add(cm);
                }
            }
        }

        // CargoManifest: update in-place to avoid severing required relationship
        if (updatedModel.CargoManifest != null)
        {
            if (vvnDataModel.CargoManifest == null)
            {
                vvnDataModel.CargoManifest = updatedModel.CargoManifest;
            }
            else
            {
                vvnDataModel.CargoManifest.Loading = updatedModel.CargoManifest.Loading;
                vvnDataModel.CargoManifest.Unloading = updatedModel.CargoManifest.Unloading;

                // Resolve containers to tracked instances to avoid multiple instances with same key
                var incomingContainers = updatedModel.CargoManifest.Containers ?? new List<ContainerModel>();
                var incomingIds = incomingContainers.Select(c => c.ContainerId).ToList();
                var trackedContainers = await _context.Set<ContainerModel>()
                    .Where(c => incomingIds.Contains(c.ContainerId))
                    .ToListAsync();

                // For containers not found in DB, keep the provided instance (will be added as new)
                var toAdd = new List<ContainerModel>();
                foreach (var inc in incomingContainers)
                {
                    var found = trackedContainers.FirstOrDefault(tc => tc.ContainerId == inc.ContainerId);
                    if (found != null) toAdd.Add(found);
                    else toAdd.Add(inc);
                }

                vvnDataModel.CargoManifest.Containers.Clear();
                foreach (var c in toAdd) vvnDataModel.CargoManifest.Containers.Add(c);
            }
        }

        // PortAuthorityOfficer: reuse tracked or DB instance
        if (updatedModel.PortAuthorityOfficer != null)
        {
            var pa = updatedModel.PortAuthorityOfficer;
            var existingPa = _context.Set<PortAuthorityOfficerModel>().Local.FirstOrDefault(x => x.Id == pa.Id) ??
                             await _context.Set<PortAuthorityOfficerModel>().FirstOrDefaultAsync(x =>
                                 x.Id == pa.Id || x.PortAuthorityOfficerId == pa.PortAuthorityOfficerId);
            if (existingPa != null)
                vvnDataModel.PortAuthorityOfficer = existingPa;
            else
            {
                if (pa.Id != 0) _context.Attach(pa).State = EntityState.Unchanged;
                vvnDataModel.PortAuthorityOfficer = pa;
            }
        }

        // ShippingAgentRepresentative: reuse tracked or DB instance (and nested ShippingAgent)
        if (updatedModel.ShippingAgentRepresentative != null)
        {
            var rep = updatedModel.ShippingAgentRepresentative;
            if (rep.ShippingAgent != null)
            {
                var sa = rep.ShippingAgent;
                var existingAgent = _context.Set<ShippingAgentModel>().Local.FirstOrDefault(x => x.Id == sa.Id) ??
                                    await _context.Set<ShippingAgentModel>().FirstOrDefaultAsync(x =>
                                        x.Id == sa.Id || x.ShippingAgentId == sa.ShippingAgentId);
                if (existingAgent != null)
                    rep.ShippingAgent = existingAgent;
                else if (sa.Id != 0)
                    _context.Attach(sa).State = EntityState.Unchanged;
            }

            var existingRep =
                _context.Set<ShippingAgentRepresentativeModel>().Local.FirstOrDefault(x => x.Id == rep.Id) ??
                await _context.Set<ShippingAgentRepresentativeModel>().FirstOrDefaultAsync(x =>
                    x.Id == rep.Id || x.ShippingAgentRepresentativeId == rep.ShippingAgentRepresentativeId);
            if (existingRep != null)
                vvnDataModel.ShippingAgentRepresentative = existingRep;
            else
            {
                vvnDataModel.ShippingAgentRepresentative = rep;
            }
        }

        // AssignedDock: reuse tracked or DB instance
        if (updatedModel.AssignedDock != null)
        {
            var dock = updatedModel.AssignedDock;
            var existingDock = _context.Set<DockDataModel>().Local.FirstOrDefault(x => x.Id == dock.Id) ??
                               await _context.Set<DockDataModel>()
                                   .FirstOrDefaultAsync(x => x.Id == dock.Id || x.DockId == dock.DockId);
            if (existingDock != null)
                vvnDataModel.AssignedDock = existingDock;
            else
            {
                // Prefer DB/tracked instance; if none found, assign provided model without attaching to avoid identity conflicts.
                vvnDataModel.AssignedDock = dock;
            }
        }

        _context.Entry(vvnDataModel).State = EntityState.Modified;
        await _context.SaveChangesAsync();
        return _vvnMapper.ToDomain(vvnDataModel);
    }

    /// <summary>
    /// Checks if a VesselVisitNotification exists in the database.
    /// </summary>
    /// <param name="id">The unique identifier of the VesselVisitNotification.</param>
    /// <returns>True if the VesselVisitNotification exists; otherwise, false.</returns>
    public async Task<bool> NotificationExists(VesselVisitNotificationId id)
    {
        VesselVisitNotificationModel? vvnDataModel = await _context.Set<VesselVisitNotificationModel>()
            .Include(d => d.Vessel).ThenInclude(v => v.VesselType)
            .Include(d => d.Vessel).ThenInclude(v => v.Dock)
            .Include(d => d.Vessel).ThenInclude(v => v.ShippingAgent)
            .Include(d => d.CrewManifest).ThenInclude(cm => cm.CrewMembers)
            .Include(d => d.CargoManifest).ThenInclude(cm => cm.Containers)
            .Include(d => d.PortAuthorityOfficer)
            .Include(d => d.ShippingAgentRepresentative).ThenInclude(r => r.ShippingAgent)
            .Include(d => d.AssignedDock)
            .FirstOrDefaultAsync(vvn => vvn.VesselVisitNotificationId == id.Value);

        if (vvnDataModel != null)
            await EnsureShippingAgentLoaded(vvnDataModel);

        return vvnDataModel != null;
    }

    // Ensure ShippingAgent navigation is present for each VVN's Vessel. This handles cases where FK exists but navigation wasn't populated.
    private async Task EnsureShippingAgentsLoaded(IEnumerable<VesselVisitNotificationModel> models)
    {
        if (models == null) return;

        foreach (var m in models)
        {
            if (m?.Vessel == null) continue;
            if (m.Vessel.ShippingAgent != null) continue;
            if (m.Vessel.OwnerId == 0) continue;

            var sa = await _context.Set<ShippingAgentModel>().FindAsync(m.Vessel.OwnerId);
            if (sa != null) m.Vessel.ShippingAgent = sa;
        }
    }

    private async Task EnsureShippingAgentLoaded(VesselVisitNotificationModel? model)
    {
        if (model == null || model.Vessel == null) return;
        if (model.Vessel.ShippingAgent != null) return;
        if (model.Vessel.OwnerId == 0) return;

        var sa = await _context.Set<ShippingAgentModel>().FindAsync(model.Vessel.OwnerId);
        if (sa != null) model.Vessel.ShippingAgent = sa;
    }
}