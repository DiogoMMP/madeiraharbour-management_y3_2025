using Domain.Model.Container.Entities;
using Domain.Model.Container.ValueObjects;
using Domain.Model.Shared;

namespace Domain.Factories;

public class ContainerFactory : IContainerFactory
{
    /// <summary>
    /// Factory method to create a new Container instance.
    /// </summary>
    /// <param name="containerId">
    /// Container ID
    /// </param>
    /// <param name="cargo">
    /// Cargo quantity
    /// </param>
    /// <param name="cargoType">
    /// Cargo type
    /// </param>
    /// <param name="description">
    /// Container description
    /// </param>
    /// <param name="row">
    /// Row position
    /// </param>
    /// <param name="bay">
    /// Bay position
    /// </param>
    /// <param name="tier">
    /// Tier position
    /// </param>
    /// <param name="size">
    /// Container size
    /// </param>
    /// <returns>
    /// New Container
    /// </returns>
    public Container NewContainer(ContainerId containerId, Cargo cargo, CargoType cargoType, Description description, Rows row,
        Bays bay, Tiers tier, Size size)
    {
        return new Container(containerId, cargo, cargoType, description, row, bay, tier, size);
    }
}