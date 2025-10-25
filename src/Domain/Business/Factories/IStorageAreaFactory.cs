using Domain.Model.Container.Entities;
using Domain.Model.Shared;
using Domain.Model.StorageArea.Entities;
using Domain.Model.StorageArea.ValueObjects;

namespace Domain.Factories;

public interface IStorageAreaFactory
{
    StorageArea NewStorageArea(StorageId storageId, Ocuppancy ocuppancy, StorageType storageType, Capacity capacity,
        Location location, Rows rows, Bays bays, Tiers tiers, List<Container> containers);

}