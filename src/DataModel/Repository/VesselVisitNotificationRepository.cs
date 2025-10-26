using DataModel.Mapper;
using DataModel.Model;
using Domain.Model.ShippingAgentRepresentative.ValueObjects;
using Domain.Model.Vessel.ValueObjects;
using Domain.Model.VesselVisitNotification.Entities;
using Domain.Model.VesselVisitNotification.ValueObjects;
using Domain.Repository;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.ChangeTracking;
using System.Linq;

namespace DataModel.Repository;

/// <summary>
/// Repository for managing VesselVisitNotification entities.
/// </summary>
public class VesselVisitNotificationRepository : GenericRepository<VesselVisitNotification>, IVesselVisitNotificationRepository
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
                .Include(d => d.CrewManifest).ThenInclude(cm => cm.CrewMembers)
                .Include(d => d.CargoManifest).ThenInclude(cm => cm.Containers)
                .Include(d => d.PortAuthorityOfficer)
                .Include(d => d.ShippingAgentRepresentative).ThenInclude(r => r.ShippingAgent)
                .Include(d => d.AssignedDock)
                .ToListAsync();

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
            .Include(d => d.CrewManifest).ThenInclude(cm => cm.CrewMembers)
            .Include(d => d.CargoManifest).ThenInclude(cm => cm.Containers)
            .Include(d => d.PortAuthorityOfficer)
            .Include(d => d.ShippingAgentRepresentative).ThenInclude(r => r.ShippingAgent)
            .Include(d => d.AssignedDock)
            .FirstOrDefaultAsync(vvn => vvn.VesselVisitNotificationId == id.Value);
        
        if (vvnDataModel == null)
            return null;
        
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
            .Include(d => d.CrewManifest).ThenInclude(cm => cm.CrewMembers)
            .Include(d => d.CargoManifest).ThenInclude(cm => cm.Containers)
            .Include(d => d.PortAuthorityOfficer)
            .Include(d => d.ShippingAgentRepresentative).ThenInclude(r => r.ShippingAgent)
            .Include(d => d.AssignedDock)
            .Where(vvn => vvn.Vessel.IMO == vesselImo.Value)
            .ToListAsync();
        
        if (vvnDataModels == null || !vvnDataModels.Any())
            return [];
        
        return _vvnMapper.ToDomain(vvnDataModels);
    }

    /// <summary>
    /// Retrieves VesselVisitNotifications by shipping agent representative.
    /// </summary>
    /// <param name="representativeId">The identifier of the shipping agent representative.</param>
    /// <returns>A collection of <see cref="VesselVisitNotification"/> entities.</returns>
    public async Task<IEnumerable<VesselVisitNotification>> GetByRepresentativeAsync(ShippingAgentRepresentativeId representativeId)
    {
        var vvnDataModels = await _context.Set<VesselVisitNotificationModel>()
            .Include(d => d.Vessel).ThenInclude(v => v.VesselType)
            .Include(d => d.Vessel).ThenInclude(v => v.Dock)
            .Include(d => d.CrewManifest).ThenInclude(cm => cm.CrewMembers)
            .Include(d => d.CargoManifest).ThenInclude(cm => cm.Containers)
            .Include(d => d.PortAuthorityOfficer)
            .Include(d => d.ShippingAgentRepresentative).ThenInclude(r => r.ShippingAgent)
            .Include(d => d.AssignedDock)
            .Where(vvn => vvn.ShippingAgentRepresentative.ShippingAgentRepresentativeId == representativeId.Value)
            .ToListAsync();
        
        if (vvnDataModels == null || !vvnDataModels.Any())
            return [];
        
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
            .Include(d => d.CrewManifest).ThenInclude(cm => cm.CrewMembers)
            .Include(d => d.CargoManifest).ThenInclude(cm => cm.Containers)
            .Include(d => d.PortAuthorityOfficer)
            .Include(d => d.ShippingAgentRepresentative).ThenInclude(r => r.ShippingAgent)
            .Include(d => d.AssignedDock)
            .Where(vvn => vvn.VVNStatus == status.ToString())
            .ToListAsync();
        
        if (vvnDataModels == null || !vvnDataModels.Any())
            return [];
        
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
            .Include(d => d.CrewManifest).ThenInclude(cm => cm.CrewMembers)
            .Include(d => d.CargoManifest).ThenInclude(cm => cm.Containers)
            .Include(d => d.PortAuthorityOfficer)
            .Include(d => d.ShippingAgentRepresentative).ThenInclude(r => r.ShippingAgent)
            .Include(d => d.AssignedDock)
            .ToListAsync();

        var filtered = vvnDataModels
            .Where(vvn =>
            {
                var dt = ConvertToDateTime(vvn.DateArrival);
                return dt >= start && dt <= end;
            })
            .ToList();
        
        if (vvnDataModels == null || !vvnDataModels.Any())
            return [];
        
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
        
        EntityEntry<VesselVisitNotificationModel> vvnModelEntityEntry = _context.Set<VesselVisitNotificationModel>().Add(vvnModel);
        
        await _context.SaveChangesAsync();
        
        return _vvnMapper.ToDomain(vvnModelEntityEntry.Entity)!; 
    }

    /// <summary>
    /// Updates an existing VesselVisitNotification in the database.
    /// </summary>
    /// <param name="id">The unique identifier of the VesselVisitNotification to update.</param>
    /// <param name="notification">The VesselVisitNotification entity with updated values.</param>
    /// <param name="errorMessages">A list to collect error messages during the update process.</param>
    /// <returns>The updated <see cref="VesselVisitNotification"/> entity if successful; otherwise, null.</returns>
    public async Task<VesselVisitNotification?> Update(VesselVisitNotificationId id, VesselVisitNotification notification, List<string> errorMessages)
    {
        if (string.IsNullOrWhiteSpace(id.Value))
        {
            errorMessages.Add("Invalid VesselVisitNotificationId");
            return null;
        }
        
        VesselVisitNotificationModel? vvnDataModel = await _context.Set<VesselVisitNotificationModel>()
            .Include(d => d.Vessel).ThenInclude(v => v.VesselType)
            .Include(d => d.Vessel).ThenInclude(v => v.Dock)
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
        vvnDataModel.Vessel = updatedModel.Vessel;
        vvnDataModel.CrewManifest = updatedModel.CrewManifest;
        vvnDataModel.CargoManifest = updatedModel.CargoManifest;
        vvnDataModel.PortAuthorityOfficer = updatedModel.PortAuthorityOfficer;
        vvnDataModel.ShippingAgentRepresentative = updatedModel.ShippingAgentRepresentative;
        vvnDataModel.AssignedDock = updatedModel.AssignedDock;
 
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
            .Include(d => d.CrewManifest).ThenInclude(cm => cm.CrewMembers)
            .Include(d => d.CargoManifest).ThenInclude(cm => cm.Containers)
            .Include(d => d.PortAuthorityOfficer)
            .Include(d => d.ShippingAgentRepresentative).ThenInclude(r => r.ShippingAgent)
            .Include(d => d.AssignedDock)
            .FirstOrDefaultAsync(vvn => vvn.VesselVisitNotificationId == id.Value);

        return vvnDataModel != null;
    }
}