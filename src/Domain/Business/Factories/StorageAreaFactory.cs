using Domain.Model.Container.Entities;
using Domain.Model.Shared;
using Domain.Model.StorageArea.Entities;
using Domain.Model.StorageArea.ValueObjects;

namespace Domain.Factories;

public class StorageAreaFactory : IStorageAreaFactory
{
    public StorageArea NewStorageArea(StorageId storageId, Ocuppancy ocuppancy, StorageType storageType,
        Capacity capacity, Location location, Rows rows, Bays bays, Tiers tiers, List<Container> containers)
    {
        return new StorageArea(storageId, ocuppancy, storageType, capacity, location, rows, bays, tiers, containers
        );
    }
}