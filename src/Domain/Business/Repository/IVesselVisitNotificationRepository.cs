using Domain.Model.Dock.ValueObjects;
using Domain.Model.PortAuthorityOfficer.Entities;
using Domain.Model.VesselVisitNotification.Entities;
using Domain.Model.VesselVisitNotification.ValueObjects;
using Domain.Model.ShippingAgentRepresentative.ValueObjects;
using Domain.Model.Vessel.ValueObjects;

namespace Domain.Repository;

public interface IVesselVisitNotificationRepository : IGenericRepository<VesselVisitNotification>
{
    // --- Basic Retrieval ---
    Task<IEnumerable<VesselVisitNotification>> GetAllAsync();
    Task<VesselVisitNotification?> GetByNotificationIdAsync(VesselVisitNotificationId id);
    Task<IEnumerable<VesselVisitNotification>> GetByVesselAsync(IMO vesselImo);
    Task<IEnumerable<VesselVisitNotification>> GetByRepresentativeAsync(ShippingAgentRepresentativeId representativeId);
    
    // --- State Filtering ---
    Task<IEnumerable<VesselVisitNotification>> GetByStatusAsync(VVNStatus status);
    Task<IEnumerable<VesselVisitNotification>> GetBySubmissionDateRangeAsync(DateTime start, DateTime end);

    // --- Registration & Update ---
    Task<VesselVisitNotification> Register(VesselVisitNotification notification);
    Task<VesselVisitNotification?> Update(VesselVisitNotificationId id, VesselVisitNotification notification, List<string> errorMessages);

    // --- Existence Checks ---
    Task<bool> NotificationExists(VesselVisitNotificationId id);
    
    // --- Advanced Queries ---
    /// <summary>
    /// Returns the next sequence number for Vessel Visit Notifications for the current year (count + 1).
    /// </summary>
    Task<int> GetNextVvnSequenceNumberAsync();
}