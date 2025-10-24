using Domain.Model.Container.Entities;
using Domain.Model.Container.ValueObjects;
using Domain.Model.Shared;

namespace Domain.Factories;

public interface IContainerFactory
{
    public Container NewContainer(
        ContainerId containerId,
        Cargo cargo,
        CargoType cargoType,
        Description description,
        Rows row,
        Bays bay,
        Tiers tier,
        Size size);
}