using Domain.Model.StorageArea.Entities;
using Domain.Model.StorageArea.ValueObjects;

namespace Domain.Repository;

public interface IStorageAreaRepository : IGenericRepository<StorageArea>
{
    Task<IEnumerable<StorageArea>> GetStorageAreasAsync();
    Task<StorageArea?> GetStorageAreaByStorageIdAsync(StorageId id);
    Task<IEnumerable<StorageArea?>> GetStorageAreaByLocationAsync(Domain.Model.Shared.Location location);

    Task<StorageArea> Register(StorageArea storageArea);

    Task<StorageArea?> Update(StorageId currentStorageId, StorageArea storageArea, List<string> errorMessages);

    Task<bool> StorageAreaExistsStorageId(StorageId id);

    // Add a single container (by container business id) to the storage area. Returns the updated StorageArea or null and populates errors.
    Task<StorageArea?> AddContainer(StorageId storageId, string containerId, List<string> errorMessages);
    Task<StorageArea?> RemoveContainer(StorageId storageId, string containerId, List<string> errors);
}
