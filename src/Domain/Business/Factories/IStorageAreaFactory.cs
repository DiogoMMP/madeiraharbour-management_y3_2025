using Domain.Model.StorageArea.Entities;

namespace Domain.Factories
{
    public interface IStorageAreaFactory
    {
        StorageArea NewStorageArea(long id);
    }
}
