using Domain.Model.StorageArea.Entities;

namespace Domain.Factories
{
    public class StorageAreaFactory : IStorageAreaFactory
    {
        // Create a minimal StorageArea instance for attachment/assignment purposes.
        public StorageArea NewStorageArea(long id)
        {
            // Name and Capacity are not required for assignment resolution; set sensible defaults.
            return new StorageArea(id, string.Empty, 0);
        }
    }
}