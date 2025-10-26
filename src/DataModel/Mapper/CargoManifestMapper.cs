using DataModel.DTO;
using DataModel.Model;
using Domain.Factories;
using Domain.Model.CargoManifest.Entities;
using Domain.Model.CargoManifest.ValueObjects;
using Domain.Model.Container.Entities;
using Domain.Model.VesselVisitNotification.ValueObjects;

namespace DataModel.Mapper;

/// <summary>
/// Mapper for CargoManifest domain entities, data models and DTOs.
/// </summary>
public class CargoManifestMapper
{
    private readonly ICargoManifestFactory _cargoManifestFactory;
    private readonly ContainerMapper _containerMapper;

    public CargoManifestMapper(ICargoManifestFactory cargoManifestFactory, ContainerMapper containerMapper)
    {
        _cargoManifestFactory = cargoManifestFactory ?? throw new ArgumentNullException(nameof(cargoManifestFactory));
        _containerMapper = containerMapper ?? throw new ArgumentNullException(nameof(containerMapper));
    }

    /// <summary>
    /// Convert a CargoManifestModel to a domain CargoManifest (requires the VVN id)
    /// </summary>
    public CargoManifest ToDomain(CargoManifestModel model, VesselVisitNotificationId vvnId)
    {
        if (model == null) throw new ArgumentNullException(nameof(model));
        if (vvnId == null) throw new ArgumentNullException(nameof(vvnId));

        var containers = _containerMapper.ToDomainList(model.Containers);

        if (model.Loading && model.Unloading)
            return _cargoManifestFactory.NewLoadingAndUnloadingManifest(Loading.Present(), Unloading.Present(), vvnId, containers);
        if (model.Loading)
            return _cargoManifestFactory.NewLoadingManifest(Loading.Present(), vvnId, containers);
        if (model.Unloading)
            return _cargoManifestFactory.NewUnloadingManifest(Unloading.Present(), vvnId, containers);

        return _cargoManifestFactory.NewMaintenanceManifest(vvnId, containers);
    }

    /// <summary>
    /// Convert a collection of CargoManifestModel to domain objects (same VVN id applies)
    /// </summary>
    public IEnumerable<CargoManifest> ToDomain(IEnumerable<CargoManifestModel> models, VesselVisitNotificationId vvnId)
    {
        if (models == null) throw new ArgumentNullException(nameof(models));
        return models.Select(m => ToDomain(m, vvnId)).ToList();
    }

    /// <summary>
    /// Convert a CargoManifestDTO to domain CargoManifest (uses factory)
    /// </summary>
    public CargoManifest ToDomain(CargoManifestDTO dto, VesselVisitNotificationId vvnId)
    {
        if (dto == null) throw new ArgumentNullException(nameof(dto));
        if (vvnId == null) throw new ArgumentNullException(nameof(vvnId));

        var containers = dto.Containers?.Select(cdto => _containerMapper.ToDomain(cdto)).ToList() ?? new List<Container>();

        if (dto.Loading && dto.Unloading)
            return _cargoManifestFactory.NewLoadingAndUnloadingManifest(Loading.Present(), Unloading.Present(), vvnId, containers);
        if (dto.Loading)
            return _cargoManifestFactory.NewLoadingManifest(Loading.Present(), vvnId, containers);
        if (dto.Unloading)
            return _cargoManifestFactory.NewUnloadingManifest(Unloading.Present(), vvnId, containers);

        return _cargoManifestFactory.NewMaintenanceManifest(vvnId, containers);
    }

    /// <summary>
    /// Convert domain CargoManifest to CargoManifestModel
    /// </summary>
    public CargoManifestModel ToDataModel(CargoManifest domain)
    {
        if (domain == null) throw new ArgumentNullException(nameof(domain));
        return new CargoManifestModel(domain);
    }

    /// <summary>
    /// Update an existing CargoManifestModel with values from a domain CargoManifest
    /// </summary>
    public bool UpdateDataModel(CargoManifestModel model, CargoManifest domain)
    {
        if (model == null) throw new ArgumentNullException(nameof(model));
        if (domain == null) throw new ArgumentNullException(nameof(domain));

        model.Loading = domain.GetLoading().IsPresent;
        model.Unloading = domain.GetUnloading().IsPresent;
        model.Containers = domain.GetContainers().Select(c => _containerMapper.ToDataModel(c)).ToList();
        return true;
    }

    /// <summary>
    /// Convert domain CargoManifest to DTO
    /// </summary>
    public CargoManifestDTO ToDTO(CargoManifest domain)
    {
        if (domain == null) throw new ArgumentNullException(nameof(domain));
        var containersDto = domain.GetContainers().Select(c => _containerMapper.ToDto(c)).ToList();
        return new CargoManifestDTO(domain.GetLoading().IsPresent, domain.GetUnloading().IsPresent, containersDto);
    }

    /// <summary>
    /// Convert collection of domain CargoManifest to DTOs
    /// </summary>
    public IEnumerable<CargoManifestDTO> ToDTO(IEnumerable<CargoManifest> domains)
    {
        if (domains == null) throw new ArgumentNullException(nameof(domains));
        return domains.Select(d => ToDTO(d)).ToList();
    }

    /// <summary>
    /// Update an existing CargoManifest domain object using a DTO (replaces containers and manifests)
    /// </summary>
    public CargoManifest UpdateToDomain(CargoManifest domain, CargoManifestDTO dto, VesselVisitNotificationId vvnId)
    {
        if (domain == null) throw new ArgumentNullException(nameof(domain));
        if (dto == null) throw new ArgumentNullException(nameof(dto));
        if (vvnId == null) throw new ArgumentNullException(nameof(vvnId));

        // set manifests
        if (dto.Loading)
            domain.AddLoadingManifest(Loading.Present());
        else
            domain.RemoveLoadingManifest();

        if (dto.Unloading)
            domain.AddUnloadingManifest(Unloading.Present());
        else
            domain.RemoveUnloadingManifest();

        // replace containers
        var containers = dto.Containers?.Select(cdto => _containerMapper.ToDomain(cdto)).ToList() ?? new List<Container>();
        domain.Containers = containers;

        return domain;
    }
}