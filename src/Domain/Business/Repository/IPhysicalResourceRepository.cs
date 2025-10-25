using Domain.Model.PhysicalResource.Entities;
using Domain.Model.PhysicalResource.ValueObjects;
using Domain.Model.Qualification.Entities;

namespace Domain.Repository;

/// <summary>
/// Repository contract for <see cref="PhysicalResource"/> persistence and queries.
/// Follows the style of <see cref="IStaffRepository"/>: expose common query methods,
/// specialized lookups and lifecycle operations (Add/Update/Deactivate/Activate).
/// Implementations should handle mapping to data models and DB access.
/// </summary>
public interface IPhysicalResourceRepository : IGenericRepository<PhysicalResource>
{
    Task<IEnumerable<PhysicalResource>> GetPhysicalResourcesAsync();

    Task<PhysicalResource?> GetPhysicalResourceByIdAsync(string physicalResourceId);

    Task<IEnumerable<PhysicalResource>> GetPhysicalResourcesByDescriptionAsync(string description);

    Task<IEnumerable<PhysicalResource>> GetPhysicalResourcesByTypeAsync(PhysicalResourceType type);

    Task<IEnumerable<PhysicalResource>> GetPhysicalResourcesByStatusAsync(PhysicalResourceStatus status);

    Task<IEnumerable<PhysicalResource>> GetPhysicalResourcesByAssignedDockAsync(string dockId);

    Task<IEnumerable<PhysicalResource>> GetPhysicalResourcesByAssignedStorageAreaAsync(long storageAreaId);

    Task<IEnumerable<PhysicalResource>> GetPhysicalResourcesByQualificationAsync(List<Qualification> qualifications);

    new Task<PhysicalResource?> Add(PhysicalResource physicalResource);

    Task<PhysicalResource?> Update(string currentPhysicalResourceId, PhysicalResource physicalResource, List<string> errorMessages);

    Task<PhysicalResource?> Deactivate(PhysicalResource physicalResource);

    Task<PhysicalResource?> Activate(PhysicalResource physicalResource);

    Task<bool> PhysicalResourceExistsId(string id);

    Task<bool> PhysicalResourceExistsCode(string code);
}