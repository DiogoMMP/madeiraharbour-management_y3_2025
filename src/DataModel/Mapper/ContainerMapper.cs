using DataModel.DTO;
using DataModel.Model;
using Domain.Factories;
using Domain.Model.Container.Entities;
using Domain.Model.Container.ValueObjects;
using Domain.Model.Shared;

namespace DataModel.Mapper;

/// <summary>
/// Mapper class for converting between Container domain entities, data models, and DTOs.
/// </summary>
public class ContainerMapper
{
    private readonly IContainerFactory _containerFactory;

    public ContainerMapper(IContainerFactory containerFactory)
    {
        _containerFactory = containerFactory;
    }

    /// <summary>
    /// Converts a ContainerModel to a Container domain entity.
    /// </summary>
    public Container ToDomain(ContainerModel containerModel)
    {
        if (containerModel == null) throw new ArgumentNullException(nameof(containerModel));

        var containerId = ContainerId.Parse(containerModel.ContainerId);
        var cargo = Cargo.Create(containerModel.CargoTeu);
        var cargoType = ParseCargoType(containerModel.CargoType);

        var description = new Description(containerModel.Description);
        var row = new Rows(containerModel.Row);
        var bay = new Bays(containerModel.Bay);
        var tier = new Tiers(containerModel.Tier);
        var size = new Size(containerModel.SizeTeu);

        var container = _containerFactory.NewContainer(containerId, cargo, cargoType, description, row, bay, tier, size);
        return container;
    }

    /// <summary>
    /// Converts a ContainerDTO to a Container domain entity.
    /// </summary>
    public Container ToDomain(ContainerDTO containerDto)
    {
        if (containerDto == null) throw new ArgumentNullException(nameof(containerDto));

        var containerId = ContainerId.Parse(containerDto.ContainerId);
        var cargo = Cargo.Create(containerDto.CargoTeu);
        var cargoType = ParseCargoType(containerDto.CargoType);

        var description = new Description(containerDto.Description);
        var row = new Rows(containerDto.Row);
        var bay = new Bays(containerDto.Bay);
        var tier = new Tiers(containerDto.Tier);
        var size = new Size(containerDto.SizeTeu);

        return _containerFactory.NewContainer(containerId, cargo, cargoType, description, row, bay, tier, size);
    }

    /// <summary>
    /// Updates an existing Container domain entity from a DTO.
    /// </summary>
    public Container UpdateToDomain(Container container, ContainerDTO containerDto)
    {
        if (container == null) throw new ArgumentNullException(nameof(container));
        if (containerDto == null) throw new ArgumentNullException(nameof(containerDto));

        // Update description
        container.UpdateDescription(new Description(containerDto.Description));

        // Update cargo type
        var parsedCt = ParseCargoType(containerDto.CargoType);
        container.UpdateCargoType(parsedCt);

        // Update location
        container.UpdateLocation(new Rows(containerDto.Row), new Bays(containerDto.Bay), new Tiers(containerDto.Tier));

        // Update cargo (use TryUpdateCargo to respect capacity checks)
        var newCargo = Cargo.Create(containerDto.CargoTeu);
        if (!container.TryUpdateCargo(newCargo, out var error))
            throw new ArgumentException(error ?? "Failed to update cargo");

        return container;
    }

    /// <summary>
    /// Parse a cargo type string to the CargoType enum using tolerant mappings for common synonyms.
    /// Falls back to CargoType.Regular if parsing fails (to avoid 0/undefined enum values).
    /// </summary>
    private static CargoType ParseCargoType(string? raw)
    {
        if (string.IsNullOrWhiteSpace(raw)) return CargoType.Regular;
        // Try direct parse first
        if (Enum.TryParse<CargoType>(raw, true, out var ct)) return ct;

        // Normalize and map common synonyms
        var s = raw.Trim().ToLowerInvariant();
        return s switch
        {
            // general synonyms
            "general" => CargoType.Regular,
            "regular" => CargoType.Regular,
            "std" => CargoType.Regular,

            // refrigerated synonyms
            "reefer" => CargoType.Refrigerated,
            "refrigerated" => CargoType.Refrigerated,
            "ref" => CargoType.Refrigerated,

            // dangerous / hazmat
            "dangerous" => CargoType.Dangerous,
            "hazmat" => CargoType.Dangerous,
            "hazardous" => CargoType.Dangerous,

            // oversized
            "oversized" => CargoType.Oversized,
            "oversize" => CargoType.Oversized,
            _ => CargoType.Regular
        };
    }

    /// <summary>
    /// Converts a collection of ContainerModel to a list of Container domain entities.
    /// </summary>
    public List<Container> ToDomainList(IEnumerable<ContainerModel?> containerModels)
    {
        if (containerModels == null) throw new ArgumentNullException(nameof(containerModels));

        return containerModels
            .Where(cm => cm != null)
            .Select(cm => ToDomain(cm!))
            .ToList();
    }

    /// <summary>
    /// Converts a Container domain entity to a ContainerModel or returns null if the entity is null.
    /// </summary>
    public ContainerModel? ToDataModelNull(Container? container)
    {
        if (container == null) return null;
        return new ContainerModel(container);
    }

    /// <summary>
    /// Converts a Container domain entity to a ContainerModel.
    /// </summary>
    public ContainerModel ToDataModel(Container container)
    {
        if (container == null) throw new ArgumentNullException(nameof(container));
        return new ContainerModel(container);
    }

    /// <summary>
    /// Converts a Container domain entity to a DTO.
    /// </summary>
    public ContainerDTO ToDto(Container container)
    {
        if (container == null) throw new ArgumentNullException(nameof(container));

        return new ContainerDTO(
            container.GetContainerId().ToString(),
            container.GetCargo().Teu,
            container.GetCargoType().ToString(),
            container.GetDescription().ToString(),
            container.GetRow().Value,
            container.GetBay().Value,
            container.GetTier().Value,
            container.GetSize().teuValue
        );
    }

    /// <summary>
    /// Converts a collection of Container domain entities to a list of DTOs.
    /// </summary>
    public List<ContainerDTO> ToDtoList(IEnumerable<Container?> containers)
    {
        if (containers == null) throw new ArgumentNullException(nameof(containers));
        return containers.Where(c => c != null).Select(c => ToDto(c!)).ToList();
    }

    /// <summary>
    /// Updates an existing ContainerModel with values from another ContainerModel.
    /// </summary>
    public ContainerModel UpdateDataModel(ContainerModel updContainerModel, ContainerModel containerModel)
    {
        if (updContainerModel == null) throw new ArgumentNullException(nameof(updContainerModel));
        if (containerModel == null) throw new ArgumentNullException(nameof(containerModel));

        updContainerModel.ContainerId = containerModel.ContainerId;
        updContainerModel.CargoTeu = containerModel.CargoTeu;
        updContainerModel.CargoType = containerModel.CargoType;
        updContainerModel.Description = containerModel.Description;
        updContainerModel.Row = containerModel.Row;
        updContainerModel.Bay = containerModel.Bay;
        updContainerModel.Tier = containerModel.Tier;
        updContainerModel.SizeTeu = containerModel.SizeTeu;

        return updContainerModel;
    }
}