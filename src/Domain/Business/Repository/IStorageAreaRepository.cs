using Domain.Model.StorageArea.Entities;
using Domain.Model.StorageArea.ValueObjects;

namespace Domain.Repository;

public interface IStorageAreaRepository : IGenericRepository<StorageArea>
{
    Task<IEnumerable<StorageArea>> GetStorageAreasAsync();
    Task<StorageArea?> GetStorageAreaByStorageIdAsync(StorageId id);
    Task<StorageArea?> GetStorageAreaByLocationAsync(Domain.Model.Shared.Location location);

    Task<StorageArea> Register(StorageArea storageArea);

    Task<StorageArea?> Update(StorageId currentStorageId, StorageArea storageArea, List<string> errorMessages);

    Task<bool> StorageAreaExistsStorageId(StorageId id);
}
