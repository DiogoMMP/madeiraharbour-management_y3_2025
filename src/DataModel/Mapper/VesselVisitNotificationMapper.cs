namespace DataModel.Mapper;

using System;
using System.Collections.Generic;
using System.Linq;
using DTO;
using Domain.Factories;
using Domain.Model.VesselVisitNotification.Entities;
using Domain.Model.VesselVisitNotification.ValueObjects;
using Domain.Model.Vessel.Entities;
using Domain.Model.ShippingAgentRepresentative.Entities;
using Domain.Model.PortAuthorityOfficer.ValueObjects;
using Domain.Model.Container.ValueObjects;
using Domain.Model.Container.Entities;
using Domain.Model.Shared;
using Domain.Model.CargoManifest.ValueObjects;
using Domain.Model.CargoManifest.Entities;
using Model;

/// <summary>
/// Mapper class for converting between VesselVisitNotification domain entities, data models, and DTOs.
/// </summary>
public class VesselVisitNotificationMapper
{
    /// <summary>
    /// Factory for creating VesselVisitNotification domain entities.
    /// </summary>
    private readonly IVesselVisitNotificationFactory _vvnFactory;

    /// <summary>
    /// Factory for creating CrewMember domain entities.
    /// </summary>
    private readonly ICrewMemberFactory _crewMemberFactory;

    /// <summary>
    /// Factory for creating CrewManifest domain entities.
    /// </summary>
    private readonly ICrewManifestFactory _crewManifestFactory;

    /// <summary>
    /// Factory for creating CargoManifest domain entities.
    /// </summary>
    private readonly ICargoManifestFactory _cargoManifestFactory;

    /// <summary>
    /// Factory for creating PortAuthorityOfficer domain entities.
    /// </summary>
    private readonly IPortAuthorityOfficerFactory _portAuthorityOfficerFactory;

    /// <summary>
    /// Factory for creating Container domain entities.
    /// </summary>
    private readonly IContainerFactory _containerFactory;

    /// <summary>
    /// Constructor for VesselVisitNotificationMapper.
    /// </summary>
    /// <param name="vvnFactory">
    /// Factory for creating VesselVisitNotification domain entities.
    /// </param>
    /// <param name="crewMemberFactory">
    /// Factory for creating CrewMember domain entities.
    /// </param>
    /// <param name="crewManifestFactory">
    /// Factory for creating CrewManifest domain entities.
    /// </param>
    /// <param name="cargoManifestFactory">
    /// Factory for creating CargoManifest domain entities.
    /// </param>
    /// <param name="portAuthorityOfficerFactory">
    /// Factory for creating PortAuthorityOfficer domain entities.
    /// </param>
    /// <param name="containerFactory">
    /// Factory for creating Container domain entities.
    /// </param>
    /// <exception cref="ArgumentNullException">
    /// Thrown if any of the factory parameters are null.
    /// </exception>
    public VesselVisitNotificationMapper(
        IVesselVisitNotificationFactory vvnFactory,
        ICrewMemberFactory crewMemberFactory,
        ICrewManifestFactory crewManifestFactory,
        ICargoManifestFactory cargoManifestFactory,
        IPortAuthorityOfficerFactory portAuthorityOfficerFactory,
        IContainerFactory containerFactory)
    {
        _vvnFactory = vvnFactory ?? throw new ArgumentNullException(nameof(vvnFactory));
        _crewMemberFactory = crewMemberFactory ?? throw new ArgumentNullException(nameof(crewMemberFactory));
        _crewManifestFactory = crewManifestFactory ?? throw new ArgumentNullException(nameof(crewManifestFactory));
        _cargoManifestFactory = cargoManifestFactory ?? throw new ArgumentNullException(nameof(cargoManifestFactory));
        _portAuthorityOfficerFactory = portAuthorityOfficerFactory ??
                                       throw new ArgumentNullException(nameof(portAuthorityOfficerFactory));
        _containerFactory = containerFactory ?? throw new ArgumentNullException(nameof(containerFactory));
    }


    /// <summary>
    /// Converts a VesselVisitNotificationDTO to a VesselVisitNotification domain entity.
    /// </summary>
    /// <param name="dto">
    /// The DTO to convert.
    /// </param>
    /// <param name="vessel">
    /// The associated Vessel domain entity.
    /// </param>
    /// <param name="shippingAgentRepresentative">
    /// The associated ShippingAgentRepresentative domain entity.
    /// </param>
    /// <param name="existingVvnCount">
    /// The existing count of VesselVisitNotifications for ID generation.
    /// </param>
    /// <returns>
    /// The converted VesselVisitNotification domain entity, or null if conversion fails.
    /// </returns>
    /// <exception cref="ArgumentNullException"></exception>
    public VesselVisitNotification? ToDomain(VesselVisitNotificationDTO dto, Vessel vessel,
        ShippingAgentRepresentative shippingAgentRepresentative, int existingVvnCount)
    {
        if (dto == null) throw new ArgumentNullException(nameof(dto));
        if (vessel == null) throw new ArgumentNullException(nameof(vessel));
        if (shippingAgentRepresentative == null) throw new ArgumentNullException(nameof(shippingAgentRepresentative));

        try
        {
            // Crew members (use local list to avoid inline null-coalescing warnings)
            var crewMembers = CrewMembersDtoToDomain(dto);

            // VVN id + crew manifest
            var vvnId = VesselVisitNotificationIdDtoToDomain(existingVvnCount, crewMembers, out var crewManifest);

            // Dates
            var dateArrival = new Date(dto.DateArrival.Day, dto.DateArrival.Month, dto.DateArrival.Year);
            var dateDeparture = new Date(dto.DateDeparture.Day, dto.DateDeparture.Month, dto.DateDeparture.Year);

            // Containers (use DTO's containers directly — property is non-null with default)
            var containers = ContainersDtoToDomain(dto);

            // Cargo manifest via factory using flags
            var cargoManifest = CargoManifestDtoToDomain(dto, vvnId, containers);

            // Port authority officer
            var portOfficer =
                _portAuthorityOfficerFactory.NewPortAuthorityOfficer(
                    new PortAuthorityOfficerId(dto.PortAuthorityOfficer.PortAuthorityOfficerId));

            // Create domain VVN
            var vvn = _vvnFactory.NewVesselVisitNotification(
                crewManifest,
                dateArrival,
                dateDeparture,
                cargoManifest,
                portOfficer,
                vessel,
                shippingAgentRepresentative,
                existingVvnCount
            );

            // Optional: reason
            ReasonDtoToDomain(dto, vvn);

            // Timestamp: domain only exposes adding "now"; if DTO provided we set a fresh Timestamp (adds now)
            TimestampDtoToDomain(dto, vvn);

            // Status
            StatusDtoToDomain(dto, vvn);

            return vvn;
        }
        catch (Exception ex)
        {
            Console.WriteLine($"VesselVisitNotificationMapper.ToDomain: {ex.Message}");
            return null;
        }
    }

    /// <summary>
    /// Converts VesselVisitNotificationId from DTO to domain, also creates CrewManifest.
    /// </summary>
    /// <param name="existingVvnCount">
    /// The existing count of VesselVisitNotifications for ID generation.
    /// </param>
    /// <param name="crewMembers">
    /// The list of CrewMember domain entities.
    /// </param>
    /// <param name="crewManifest">
    /// Outputs the created CrewManifest domain entity.
    /// </param>
    /// <returns>
    /// The VesselVisitNotificationId domain value object.
    /// </returns>
    private VesselVisitNotificationId VesselVisitNotificationIdDtoToDomain(int existingVvnCount,
        List<CrewMember> crewMembers,
        out CrewManifest crewManifest)
    {
        var vvnId = new VesselVisitNotificationId(existingVvnCount);
        crewManifest = _crewManifestFactory.NewCrewManifest(vvnId, crewMembers);
        return vvnId;
    }

    /// <summary>
    /// Converts VVN status from DTO to domain.
    /// </summary>
    /// <param name="dto">
    /// The DTO containing the status.
    /// </param>
    /// <param name="vvn">
    /// The VesselVisitNotification domain entity to update.
    /// </param>
    private static void StatusDtoToDomain(VesselVisitNotificationDTO dto, VesselVisitNotification vvn)
    {
        if (!string.IsNullOrWhiteSpace(dto.VVNStatus) &&
            Enum.TryParse<VVNStatus>(dto.VVNStatus, true, out var status))
            vvn.UpdateStatus(status);
    }

    /// <summary>
    /// Converts Timestamp from DTO to domain.
    /// </summary>
    /// <param name="dto">
    /// The DTO containing the timestamp.
    /// </param>
    /// <param name="vvn">
    /// The VesselVisitNotification domain entity to update.
    /// </param>
    private static void TimestampDtoToDomain(VesselVisitNotificationDTO dto, VesselVisitNotification vvn)
    {
        if (dto.Timestamp.Timestamps.Any())
        {
            vvn.UpdateTimestamp(new Timestamp());
        }
    }

    /// <summary>
    /// Converts Reason from DTO to domain.
    /// </summary>
    /// <param name="dto">
    /// The DTO containing the reason.
    /// </param>
    /// <param name="vvn">
    /// The VesselVisitNotification domain entity to update.
    /// </param>
    private static void ReasonDtoToDomain(VesselVisitNotificationDTO dto, VesselVisitNotification vvn)
    {
        if (!string.IsNullOrWhiteSpace(dto.Reason))
        {
            try
            {
                vvn.UpdateReason(new Reason(dto.Reason));
            }
            catch (Exception ex)
            {
                Console.WriteLine($"VesselVisitNotificationMapper.ToDomain: invalid reason: {ex.Message}");
            }
        }
    }

    /// <summary>
    /// Converts CargoManifest from DTO to domain.
    /// </summary>
    /// <param name="dto">
    /// The DTO containing the cargo manifest.
    /// </param>
    /// <param name="vvnId">
    /// The VesselVisitNotificationId domain value object.
    /// </param>
    /// <param name="containers">
    /// The list of Container domain entities.
    /// </param>
    /// <returns>
    /// The CargoManifest domain entity.
    /// </returns>
    private CargoManifest CargoManifestDtoToDomain(VesselVisitNotificationDTO dto, VesselVisitNotificationId vvnId,
        List<Container> containers)
    {
        CargoManifest cargoManifest;
        var loadingFlag = dto.CargoManifest.Loading;
        var unloadingFlag = dto.CargoManifest.Unloading;

        if (loadingFlag && unloadingFlag)
            cargoManifest =
                _cargoManifestFactory.NewLoadingAndUnloadingManifest(Loading.Present(), Unloading.Present(), vvnId,
                    containers);
        else if (loadingFlag)
            cargoManifest = _cargoManifestFactory.NewLoadingManifest(Loading.Present(), vvnId, containers);
        else if (unloadingFlag)
            cargoManifest = _cargoManifestFactory.NewUnloadingManifest(Unloading.Present(), vvnId, containers);
        else
            cargoManifest = _cargoManifestFactory.NewMaintenanceManifest(vvnId, containers);
        return cargoManifest;
    }

    /// <summary>
    /// Converts Containers from DTO to domain.
    /// </summary>
    /// <param name="dto">
    /// The DTO containing the cargo manifest with containers.
    /// </param>
    /// <returns>
    /// The list of Container domain entities.
    /// </returns>
    private List<Container> ContainersDtoToDomain(VesselVisitNotificationDTO dto)
    {
        var containerDtos = dto.CargoManifest.Containers;
        var containers = new List<Container>();

        foreach (var c in containerDtos)
        {
            try
            {
                if (!ContainerId.TryParse(c.ContainerId, out var containerId))
                {
                    Console.WriteLine(
                        $"VesselVisitNotificationMapper.ToDomain: invalid container id '{c.ContainerId}', skipping container");
                    continue;
                }

                var cargo = Cargo.Create(c.CargoTeu);

                // Cria o CargoType usando o Value Object
                CargoType cargoType;
                try
                {
                    cargoType = CargoType.FromString(c.CargoType);
                }
                catch
                {
                    cargoType = CargoType.FromEnum(CargoTypeEnum.Regular);
                }

                var description = new Description(string.IsNullOrWhiteSpace(c.Description) ? "No description" : c.Description);
                var row = new Rows(c.Row > 0 ? c.Row : 1);
                var bay = new Bays(c.Bay > 0 ? c.Bay : 1);
                var tier = new Tiers(c.Tier > 0 ? c.Tier : 1);
                var size = new Size(c.SizeTeu > 0 ? c.SizeTeu : 1);

                var container = _containerFactory.NewContainer(containerId!, cargo, cargoType, description, row, bay, tier, size);
                containers.Add(container);
            }
            catch (Exception ex)
            {
                Console.WriteLine($"VesselVisitNotificationMapper.ToDomain: skipping invalid container: {ex.Message}");
            }
        }

        return containers;
    }

    /// <summary>
    /// Converts CrewMembers from DTO to domain.
    /// </summary>
    /// <param name="dto">
    /// The DTO containing the crew manifest with crew members.
    /// </param>
    /// <returns>
    /// The list of CrewMember domain entities.
    /// </returns>
    private List<CrewMember> CrewMembersDtoToDomain(VesselVisitNotificationDTO dto)
    {
        var crewDtos = dto.CrewManifest.CrewMembers ?? Enumerable.Empty<CrewMemberDTO>();
        var crewMembers = new List<CrewMember>();
        foreach (var cm in crewDtos)
        {
            try
            {
                if (!CitizenId.TryCreate(cm.CitizenId, out var citizenId))
                {
                    Console.WriteLine(
                        $"VesselVisitNotificationMapper.ToDomain: invalid citizen id '{cm.CitizenId}', skipping crew member");
                    continue;
                }

                if (!Nationality.TryCreate(cm.NationalityCode, cm.NationalityName, out var nationality))
                {
                    Console.WriteLine(
                        $"VesselVisitNotificationMapper.ToDomain: invalid nationality '{cm.NationalityCode}', skipping crew member");
                    continue;
                }

                var name = new Name(cm.Name);
                if (name.Value == null)
                {
                    Console.WriteLine(
                        $"VesselVisitNotificationMapper.ToDomain: invalid name '{cm.Name}', skipping crew member");
                    continue;
                }
                var crewMember = _crewMemberFactory.NewCrewMember(citizenId!, nationality!, name);
                crewMembers.Add(crewMember);
            }
            catch (Exception ex)
            {
                Console.WriteLine(
                    $"VesselVisitNotificationMapper.ToDomain: skipping invalid crew member: {ex.Message}");
            }
        }

        return crewMembers;
    }

    /// <summary>
    /// Converts a VesselVisitNotification domain entity to a data model.
    /// </summary>
    /// <param name="domain">
    /// The domain entity to convert.
    /// </param>
    /// <returns>
    /// The converted VesselVisitNotification data model.
    /// </returns>
    /// <exception cref="ArgumentNullException">
    /// Thrown if the domain parameter is null.
    /// </exception>
    public VesselVisitNotificationModel ToDataModel(VesselVisitNotification domain)
    {
        if (domain == null) throw new ArgumentNullException(nameof(domain));
        return new VesselVisitNotificationModel(domain);
    }

    /// <summary>
    /// Converts a VesselVisitNotification domain entity to a DTO.
    /// </summary>
    /// <param name="domain">
    /// The domain entity to convert.
    /// </param>
    /// <returns>
    /// The converted VesselVisitNotificationDTO.
    /// </returns>
    /// <exception cref="ArgumentNullException">
    /// Thrown if the domain parameter is null.
    /// </exception>
    public VesselVisitNotificationDTO ToDto(VesselVisitNotification domain)
    {
        if (domain == null) throw new ArgumentNullException(nameof(domain));

        // Crew manifest
        var crewDto = new CrewManifestDTO(domain.GetCrewManifest().GetAllCrewMembers().Select(m => new CrewMemberDTO(
            m.GetCitizenId().ToString(),
            m.GetNationality().Code,
            m.GetNationality().Name ?? string.Empty,
            m.GetName().ToString() ?? string.Empty
        )).ToList());

        // Dates
        var arrival = new DateDTO(domain.GetDateArrival().Day, domain.GetDateArrival().Month,
            domain.GetDateArrival().Year);
        var departure = new DateDTO(domain.GetDateDeparture().Day, domain.GetDateDeparture().Month,
            domain.GetDateDeparture().Year);

        // Timestamp
        var timestampDto = new TimestampDTO(domain.GetTimestamp().Timestamps.ToList());

        // Cargo manifest
        var cargo = domain.GetCargoManifests();

        // Containers
        var containersDto = cargo.GetContainers().Select(c => new ContainerDTO(
            c.GetContainerId().ToString(),
            (decimal)c.GetCargo(),
            c.GetCargoType().ToString(),
            c.GetDescription().ToString(),
            c.GetRow().Value,
            c.GetBay().Value,
            c.GetTier().Value,
            c.GetSize().teuValue
        )).ToList();

        // Cargo manifest DTO
        var cargoDto =
            new CargoManifestDTO(cargo.GetLoading().IsPresent, cargo.GetUnloading().IsPresent, containersDto);

        // Port authority officer
        var portOfficerDto =
            new PortAuthorityOfficerDTO(domain.GetPortAuthorityOfficer().GetPortAuthorityOfficerId().ToString() ??
                                        string.Empty);

        // Construct and return DTO
        return new VesselVisitNotificationDTO(
            domain.GetVesselVisitNotificationId().Value,
            domain.GetVVNStatus().ToString(),
            crewDto,
            arrival,
            departure,
            domain.GetReason()?.ToString(),
            timestampDto,
            cargoDto,
            portOfficerDto,
            domain.GetVessel().GetVesselImo().Value,
            domain.GetShippingAgentRepresentative().GetShippingAgentRepresentativeId().ToString() ?? string.Empty
        );
    }

    /// <summary>
    /// Updates an existing VesselVisitNotification domain entity with data from a DTO.
    /// </summary>
    /// <param name="vvn">
    /// The existing VesselVisitNotification domain entity to update.
    /// </param>
    /// <param name="dto">
    /// The DTO containing the updated data.
    /// </param>
    /// <returns>
    /// The updated VesselVisitNotification domain entity.
    /// </returns>
    /// <exception cref="ArgumentNullException">
    /// Thrown if either the vvn or dto parameters are null.
    /// </exception>
    public VesselVisitNotification UpdateToDomain(VesselVisitNotification vvn, VesselVisitNotificationDTO dto)
    {
        if (vvn == null) throw new ArgumentNullException(nameof(vvn));
        if (dto == null) throw new ArgumentNullException(nameof(dto));

        // Dates
        DatesDtoUpdateToDomain(vvn, dto);

        // Reason
        ReasonDtoUpdateToDomain(vvn, dto);

        // Timestamp
        TimestampDtoUpdateToDomain(vvn, dto);

        // Crew manifest
        CrewManifestDtoUpdateToDomain(vvn, dto);

        // Cargo manifest
        var containers = ContainersDtoUpdateToDomain(dto);
        
        // Crew manifest
        CargoManifestDtoToDomain(vvn, dto, containers);
        
        // Status
        StatusDtoUpdateToDomain(vvn, dto);

        return vvn;
    }

    /// <summary>
    /// Updates VVN status from DTO to domain.
    /// </summary>
    /// <param name="vvn">
    /// The VesselVisitNotification domain entity to update.
    /// </param>
    /// <param name="dto">
    /// The DTO containing the status.
    /// </param>
    private static void StatusDtoUpdateToDomain(VesselVisitNotification vvn, VesselVisitNotificationDTO dto)
    {
        if (!string.IsNullOrWhiteSpace(dto.VVNStatus) && Enum.TryParse<VVNStatus>(dto.VVNStatus, true, out var st))
            vvn.UpdateStatus(st);
    }

    /// <summary>
    /// Updates CargoManifest from DTO to domain.
    /// </summary>
    /// <param name="vvn">
    /// The VesselVisitNotification domain entity to update.
    /// </param>
    /// <param name="dto">
    /// The DTO containing the cargo manifest.
    /// </param>
    /// <param name="containers">
    /// The list of Container domain entities.
    /// </param>
    private void CargoManifestDtoToDomain(VesselVisitNotification vvn, VesselVisitNotificationDTO dto, List<Container> containers)
    {
        var vvnId = vvn.GetVesselVisitNotificationId();
        CargoManifest cargoManifest;
        var loadingFlag = dto.CargoManifest.Loading;
        var unloadingFlag = dto.CargoManifest.Unloading;

        if (loadingFlag && unloadingFlag)
            cargoManifest =
                _cargoManifestFactory.NewLoadingAndUnloadingManifest(Loading.Present(), Unloading.Present(), vvnId,
                    containers);
        else if (loadingFlag)
            cargoManifest = _cargoManifestFactory.NewLoadingManifest(Loading.Present(), vvnId, containers);
        else if (unloadingFlag)
            cargoManifest = _cargoManifestFactory.NewUnloadingManifest(Unloading.Present(), vvnId, containers);
        else
            cargoManifest = _cargoManifestFactory.NewMaintenanceManifest(vvnId, containers);

        vvn.UpdateCargoManifests(cargoManifest);
    }

    /// <summary>
    /// Converts Containers from DTO to domain for update.
    /// </summary>
    /// <param name="dto">
    /// The DTO containing the cargo manifest with containers.
    /// </param>
    /// <returns>
    /// The list of Container domain entities.
    /// </returns>
    private List<Container> ContainersDtoUpdateToDomain(VesselVisitNotificationDTO dto)
    {
        var containers = new List<Container>();

        foreach (var c in dto.CargoManifest.Containers)
        {
            try
            {
                if (!ContainerId.TryParse(c.ContainerId, out var containerId))
                {
                    Console.WriteLine(
                        $"VesselVisitNotificationMapper.UpdateToDomain: invalid container id '{c.ContainerId}', skipping");
                    continue;
                }

                var cargo = Cargo.Create(c.CargoTeu);

                // Cria o CargoType usando o Value Object
                CargoType cargoType;
                try
                {
                    cargoType = CargoType.FromString(c.CargoType);
                }
                catch
                {
                    cargoType = CargoType.FromEnum(CargoTypeEnum.Regular);
                }

                var description = new Description(string.IsNullOrWhiteSpace(c.Description) ? "No description" : c.Description);
                var row = new Rows(c.Row > 0 ? c.Row : 1);
                var bay = new Bays(c.Bay > 0 ? c.Bay : 1);
                var tier = new Tiers(c.Tier > 0 ? c.Tier : 1);
                var size = new Size(c.SizeTeu > 0 ? c.SizeTeu : 1);

                var container = _containerFactory.NewContainer(containerId!, cargo, cargoType, description, row, bay, tier, size);
                containers.Add(container);
            }
            catch (Exception ex)
            {
                Console.WriteLine($"VesselVisitNotificationMapper.UpdateToDomain: skipping invalid container: {ex.Message}");
            }
        }

        return containers;
    }

    /// <summary>
    /// Updates CrewManifest from DTO to domain.
    /// </summary>
    /// <param name="vvn">
    /// The VesselVisitNotification domain entity to update.
    /// </param>
    /// <param name="dto">
    /// The DTO containing the crew manifest.
    /// </param>
    private void CrewManifestDtoUpdateToDomain(VesselVisitNotification vvn, VesselVisitNotificationDTO dto)
    {
        var crewDtos2 = (dto.CrewManifest.CrewMembers ?? Enumerable.Empty<CrewMemberDTO>()).ToList();
        if (crewDtos2.Count > 0)
        {
            var crewMembers = new List<CrewMember>();
            foreach (var cm in crewDtos2)
            {
                try
                {
                    if (!CitizenId.TryCreate(cm.CitizenId, out var citizenId))
                    {
                        Console.WriteLine(
                            $"VesselVisitNotificationMapper.UpdateToDomain: invalid citizen id '{cm.CitizenId}', skipping");
                        continue;
                    }

                    if (!Nationality.TryCreate(cm.NationalityCode, cm.NationalityName, out var nationality))
                    {
                        Console.WriteLine(
                            $"VesselVisitNotificationMapper.UpdateToDomain: invalid nationality '{cm.NationalityCode}', skipping");
                        continue;
                    }

                    var name = new Name(cm.Name);
                    var crewMember = _crewMemberFactory.NewCrewMember(citizenId!, nationality!, name);
                    crewMembers.Add(crewMember);
                }
                catch (Exception ex)
                {
                    Console.WriteLine(
                        $"VesselVisitNotificationMapper.UpdateToDomain: skipping invalid crew member: {ex.Message}");
                }
            }

            var vvnId = vvn.GetVesselVisitNotificationId();
            var newCrewManifest = _crewManifestFactory.NewCrewManifest(vvnId, crewMembers);
            vvn.UpdateCrewManifest(newCrewManifest);
        }
    }

    /// <summary>
    /// Updates Timestamp from DTO to domain.
    /// </summary>
    /// <param name="vvn">
    /// The VesselVisitNotification domain entity to update.
    /// </param>
    /// <param name="dto">
    /// The DTO containing the timestamp.
    /// </param>
    private static void TimestampDtoUpdateToDomain(VesselVisitNotification vvn, VesselVisitNotificationDTO dto)
    {
        if (dto.Timestamp.Timestamps.Any())
        {
            vvn.UpdateTimestamp(new Timestamp());
        }
    }

    /// <summary>
    /// Updates Reason from DTO to domain.
    /// </summary>
    /// <param name="vvn">
    /// The VesselVisitNotification domain entity to update.
    /// </param>
    /// <param name="dto">
    /// The DTO containing the reason.
    /// </param>
    private static void ReasonDtoUpdateToDomain(VesselVisitNotification vvn, VesselVisitNotificationDTO dto)
    {
        if (!string.IsNullOrWhiteSpace(dto.Reason))
        {
            try
            {
                vvn.UpdateReason(new Reason(dto.Reason));
            }
            catch (Exception ex)
            {
                Console.WriteLine($"VesselVisitNotificationMapper.UpdateToDomain: invalid reason: {ex.Message}");
            }
        }
    }

    /// <summary>
    /// Updates Dates from DTO to domain.
    /// </summary>
    /// <param name="vvn">
    /// The VesselVisitNotification domain entity to update.
    /// </param>
    /// <param name="dto">
    /// The DTO containing the dates.
    /// </param>
    private static void DatesDtoUpdateToDomain(VesselVisitNotification vvn, VesselVisitNotificationDTO dto)
    {
        try
        {
            vvn.UpdateDateOfArrival(new Date(dto.DateArrival.Day, dto.DateArrival.Month, dto.DateArrival.Year));
        }
        catch (Exception ex)
        {
            Console.WriteLine($"VesselVisitNotificationMapper.UpdateToDomain: invalid arrival date: {ex.Message}");
        }

        try
        {
            vvn.UpdateDateOfDeparture(new Date(dto.DateDeparture.Day, dto.DateDeparture.Month, dto.DateDeparture.Year));
        }
        catch (Exception ex)
        {
            Console.WriteLine($"VesselVisitNotificationMapper.UpdateToDomain: invalid departure date: {ex.Message}");
        }
    }

    /// <summary>
    /// Converts a collection of VesselVisitNotification domain entities to a collection of DTOs.
    /// </summary>
    /// <param name="vvns">
    /// The collection of domain entities to convert.
    /// </param>
    /// <returns>
    /// The converted collection of VesselVisitNotificationDTOs.
    /// </returns>
    /// <exception cref="ArgumentNullException">
    /// Thrown if the vvns parameter is null.
    /// </exception>
    public IEnumerable<VesselVisitNotificationDTO> ToDto(IEnumerable<VesselVisitNotification> vvns)
    {
        if (vvns == null) throw new ArgumentNullException(nameof(vvns));
        var list = new List<VesselVisitNotificationDTO>();
        foreach (var v in vvns)
        {
            list.Add(ToDto(v));
        }
        return list;
    }

    /// <summary>
    /// Converts a VesselVisitNotificationModel to a VesselVisitNotification domain entity.
    /// </summary>
    /// <param name="model">
    /// The model to convert.
    /// </param>
    /// <param name="vessel">
    /// The associated Vessel domain entity.
    /// </param>
    /// <param name="shippingAgentRepresentative">
    /// The associated ShippingAgentRepresentative domain entity.
    /// </param>
    /// <param name="existingVvnCount">
    /// The existing count of VesselVisitNotifications for ID generation.
    /// </param>
    /// <returns>
    /// The converted VesselVisitNotification domain entity, or null if conversion fails.
    /// </returns>
    /// <exception cref="ArgumentNullException">
    /// Thrown if any of the parameters are null.
    /// </exception>
    public VesselVisitNotification? ToDomain(VesselVisitNotificationModel model, Vessel vessel, ShippingAgentRepresentative shippingAgentRepresentative, int existingVvnCount)
    {
        if (model == null) throw new ArgumentNullException(nameof(model));
        if (vessel == null) throw new ArgumentNullException(nameof(vessel));
        if (shippingAgentRepresentative == null) throw new ArgumentNullException(nameof(shippingAgentRepresentative));

        try
        {
            var crewMembers = (model.CrewManifest.CrewMembers ?? new List<CrewMemberModel>()).Select(cm => new CrewMemberDTO(cm.CitizenId, cm.NationalityCode, cm.NationalityName, cm.Name)).ToList();
            var crewDto = new CrewManifestDTO(crewMembers);

            var arrivalDto = new DateDTO(model.DateArrival.Day, model.DateArrival.Month, model.DateArrival.Year);
            var departureDto = new DateDTO(model.DateDeparture.Day, model.DateDeparture.Month, model.DateDeparture.Year);
            var timestampDto = new TimestampDTO(model.Timestamp.Timestamps);

            var containersDto = (model.CargoManifest.Containers).Select(c => new ContainerDTO(c.ContainerId, c.CargoTeu, c.CargoType, c.Description, c.Row, c.Bay, c.Tier, c.SizeTeu)).ToList();
            var cargoDto = new CargoManifestDTO(model.CargoManifest.Loading, model.CargoManifest.Unloading, containersDto);

            var portOfficerDto = new PortAuthorityOfficerDTO(model.PortAuthorityOfficer.PortAuthorityOfficerId);

            var dto = new VesselVisitNotificationDTO(model.VesselVisitNotificationId, model.VVNStatus, crewDto, arrivalDto, departureDto, model.Reason, timestampDto, cargoDto, portOfficerDto, model.VesselIMO, model.ShippingAgentRepresentative);

            return ToDomain(dto, vessel, shippingAgentRepresentative, existingVvnCount);
        }
        catch (Exception ex)
        {
            Console.WriteLine($"VesselVisitNotificationMapper.ToDomain(model): {ex.Message}");
            return null;
        }
    }

    /// <summary>
    /// Converts a collection of VesselVisitNotificationModels to a list of VesselVisitNotification domain entities.
    /// </summary>
    /// <param name="models">
    /// The collection of models to convert.
    /// </param>
    /// <param name="vesselResolver">
    /// The function to resolve Vessel domain entities by IMO number.
    /// </param>
    /// <param name="shippingAgentResolver">
    /// The function to resolve ShippingAgentRepresentative domain entities by ID.
    /// </param>
    /// <param name="existingVvnCountStart">
    /// The starting count of existing VesselVisitNotifications for ID generation.
    /// </param>
    /// <returns>
    /// The converted list of VesselVisitNotification domain entities.
    /// </returns>
    /// <exception cref="ArgumentNullException">
    /// Thrown if any of the parameters are null.
    /// </exception>
    public List<VesselVisitNotification> ToDomainList(IEnumerable<VesselVisitNotificationModel> models, Func<string, Vessel?> vesselResolver, Func<string, ShippingAgentRepresentative?> shippingAgentResolver, int existingVvnCountStart = 0)
    {
        if (models == null) throw new ArgumentNullException(nameof(models));
        if (vesselResolver == null) throw new ArgumentNullException(nameof(vesselResolver));
        if (shippingAgentResolver == null) throw new ArgumentNullException(nameof(shippingAgentResolver));

        var result = new List<VesselVisitNotification>();
        var count = existingVvnCountStart;
        foreach (var m in models)
        {
            try
            {
                var vessel = vesselResolver(m.VesselIMO);
                var sar = shippingAgentResolver(m.ShippingAgentRepresentative);
                if (vessel == null || sar == null)
                {
                    Console.WriteLine($"VesselVisitNotificationMapper.ToDomainList: missing vessel or shipping agent for model Id={m.Id}, skipping.");
                    continue;
                }
                var domain = ToDomain(m, vessel, sar, count);
                if (domain != null)
                {
                    result.Add(domain);
                    count++;
                }
            }
            catch (Exception ex)
            {
                Console.WriteLine($"VesselVisitNotificationMapper.ToDomainList: skipping model Id={m.Id}: {ex.Message}");
            }
        }

        return result;
    }

    /// <summary>
    /// Updates a VesselVisitNotificationModel with data from a VesselVisitNotification domain entity.
    /// </summary>
    /// <param name="model">
    /// The model to update.
    /// </param>
    /// <param name="domain">
    /// The domain entity to source data from.
    /// </param>
    /// <returns>
    /// True if the update was successful; otherwise, false.
    /// </returns>
    /// <exception cref="ArgumentNullException">
    /// Thrown if either the model or domain parameters are null.
    /// </exception>
    public bool UpdateDataModel(VesselVisitNotificationModel model, VesselVisitNotification domain)
    {
        if (model == null) throw new ArgumentNullException(nameof(model));
        if (domain == null) throw new ArgumentNullException(nameof(domain));

        model.VesselVisitNotificationId = domain.GetVesselVisitNotificationId().Value;
        model.VVNStatus = domain.GetVVNStatus().ToString();
        model.CrewManifest = new CrewManifestModel(domain.GetCrewManifest());
        model.DateArrival = new DateModel(domain.GetDateArrival());
        model.DateDeparture = new DateModel(domain.GetDateDeparture());
        model.Reason = domain.GetReason()?.ToString();
        model.Timestamp = new TimestampModel(domain.GetTimestamp());
        model.CargoManifest = new CargoManifestModel(domain.GetCargoManifests());
        model.PortAuthorityOfficer = new PortAuthorityOfficerModel(domain.GetPortAuthorityOfficer());
        model.VesselIMO = domain.GetVessel().GetVesselImo().Value;
        model.ShippingAgentRepresentative = domain.GetShippingAgentRepresentative().GetShippingAgentRepresentativeId().ToString() ?? string.Empty;
        return true;
    }

}
