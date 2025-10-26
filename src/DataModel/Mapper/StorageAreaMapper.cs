using DataModel.DTO;
using DataModel.Model;
using Domain.Factories;
using Domain.Model.StorageArea.Entities;
using Domain.Model.StorageArea.ValueObjects;
using Domain.Model.Container.Entities;
using Domain.Model.Shared;
using System.Text.Json;

namespace DataModel.Mapper
{
    /// <summary>
    /// Mapper class for converting between StorageArea domain entities, DTOs, and data models.
    /// </summary>
    public class StorageAreaMapper
    {
        private readonly IStorageAreaFactory _storageAreaFactory;
        private readonly ContainerMapper _containerMapper;

        public StorageAreaMapper(IStorageAreaFactory storageAreaFactory, ContainerMapper containerMapper)
        {
            _storageAreaFactory = storageAreaFactory;
            _containerMapper = containerMapper;
        }

        /// <summary>
        /// Converts a StorageAreaModel to a StorageArea domain entity.
        /// </summary>
        public StorageArea ToDomain(StorageAreaModel model)
        {
            if (model == null) throw new ArgumentNullException(nameof(model));

            List<Container> containers = new List<Container>();

            foreach (var containersModel in model.Containers)
            {
                var container = _containerMapper.ToDomain(containersModel);
                containers.Add(container);
            }

            var storageArea = _storageAreaFactory.NewStorageArea(
                new StorageId(model.StorageId),
                new Ocuppancy(model.Ocuppancy),
                StorageType.FromString(model.StorageType),
                new Capacity(model.Capacity),
                new Location(model.Location),
                new Rows(model.Rows),
                new Bays(model.Bays),
                new Tiers(model.Tiers),
                containers
            );

            storageArea.Id = model.Id;

            // restore distances from JSON stored in data model (if present)
            try
            {
                if (!string.IsNullOrWhiteSpace(model.Distances))
                {
                    var dict = JsonSerializer.Deserialize<Dictionary<string, decimal>>(model.Distances) ?? new Dictionary<string, decimal>(StringComparer.Ordinal);
                    storageArea.SetDistances(dict);
                }
            }
            catch
            {
                // If deserialization fails, keep empty distances. Swallowing intentionally to avoid breaking reads.
            }

            return storageArea;
        }

        /// <summary>
        /// Converts a list of StorageAreaModel to domain entities.
        /// </summary>
        public IEnumerable<StorageArea> ToDomain(IEnumerable<StorageAreaModel> storageAreaModels)
        {
            var storageAreas = new List<StorageArea>();

            foreach (var storageAreaModel in storageAreaModels)
            {
                StorageArea storageArea = ToDomain(storageAreaModel);
                storageAreas.Add(storageArea);
            }

            return storageAreas;
        }

        /// <summary>
        /// Converts a StorageArea domain entity to a StorageAreaModel.
        /// </summary>
        public StorageAreaModel ToDataModel(StorageArea storageArea)
        {
            List<ContainerModel> containerModels = new List<ContainerModel>();
            foreach (var container in storageArea.Containers)
            {
                ContainerModel containerModel = _containerMapper.ToDataModel(container);
                containerModels.Add(containerModel);
            }
            // Use factory to create data model from domain entity. Avoids EF constructor-binding issues.
            StorageAreaModel storageAreaModel = StorageAreaModel.FromDomain(storageArea, containerModels);

            // serialize distances into the data model as JSON
            try
            {
                var distancesDict = storageArea.GetDistances();
                storageAreaModel.Distances = JsonSerializer.Serialize(distancesDict);
            }
            catch
            {
                storageAreaModel.Distances = string.Empty;
            }

            return storageAreaModel;
        }

        /// <summary>
        /// Converts a StorageArea domain entity to a StorageAreaDto.
        /// </summary>
        public StorageAreaDto ToDto(StorageArea storageArea)
        {
            if (storageArea == null) throw new ArgumentNullException(nameof(storageArea));
            
            // Build container id list if there are any containers; otherwise leave null to represent absence.
            List<string>? containers = null;
            try
            {
                var containerEntities = storageArea.Containers?.ToList();
                if (containerEntities != null && containerEntities.Count > 0)
                {
                    containers = new List<string>();
                    foreach (var container in containerEntities)
                    {
                        containers.Add(container.ContainerId.Value);
                    }
                }
            }
            catch
            {
                // If containers cannot be read for any reason, leave as null to indicate absence.
                containers = null;
            }

            var dto = new StorageAreaDto(storageArea.StorageId.Value, storageArea.Ocuppancy.Value,
                storageArea.StorageType.Value.ToString(), storageArea.Capacity.Value,
                storageArea.Location.Value, storageArea.Rows.Value, storageArea.Bays.Value, storageArea.Tiers.Value,
                containers);

            // map distances
            try
            {
                var d = storageArea.GetDistances();
                dto.Distances = d.ToDictionary(kv => kv.Key, kv => kv.Value, StringComparer.Ordinal);
            }
            catch
            {
                dto.Distances = new Dictionary<string, decimal>();
            }

            return dto;
        }

        /// <summary>
        /// Converts a list of StorageArea domain entities to DTOs.
        /// </summary>
        public IEnumerable<StorageAreaDto> ToDto(IEnumerable<StorageArea> storageAreas)
        {
            List<StorageAreaDto> storageAreaDtos = new List<StorageAreaDto>();

            foreach (StorageArea storageArea in storageAreas)
            {
                StorageAreaDto storageAreaDto = ToDto(storageArea);

                storageAreaDtos.Add(storageAreaDto);
            }

            return storageAreaDtos;
        }

        /// <summary>
        /// Updates a StorageAreaModel from a StorageArea domain entity.
        /// </summary>
        public bool UpdateDataModel(StorageAreaModel storageAreaModel, StorageArea storageArea)
        {
            if (storageAreaModel == null) throw new ArgumentNullException(nameof(storageAreaModel));
            if (storageArea == null) throw new ArgumentNullException(nameof(storageArea));

            storageAreaModel.StorageId = storageArea.StorageId.Value;
            storageAreaModel.Ocuppancy = storageArea.Ocuppancy.Value;
            storageAreaModel.StorageType = storageArea.StorageType.Value.ToString();
            storageAreaModel.Capacity = storageArea.Capacity.Value;
            storageAreaModel.Location = storageArea.Location.Value;
            storageAreaModel.Rows = storageArea.Rows.Value;
            storageAreaModel.Bays = storageArea.Bays.Value;
            storageAreaModel.Tiers = storageArea.Tiers.Value;
           
            List<Container> containers = storageArea.Containers.ToList();
            List<ContainerModel> containerModels = new List<ContainerModel>();
            foreach (var container in containers)
            {
                ContainerModel containerModel = _containerMapper.ToDataModel(container);
                containerModels.Add(containerModel);
            }
            storageAreaModel.Containers = containerModels;

            // serialize distances
            try
            {
                storageAreaModel.Distances = JsonSerializer.Serialize(storageArea.GetDistances());
            }
            catch
            {
                storageAreaModel.Distances = string.Empty;
            }

            return true;
        }

        /// <summary>
        /// Updates a StorageArea domain entity from a StorageAreaDto.
        /// </summary>
        public StorageArea UpdateToDomain(StorageArea storageArea, StorageAreaDto storageAreaDto, IEnumerable<Container> containers)
        {
            if (storageArea == null) throw new ArgumentNullException(nameof(storageArea));
            if (storageAreaDto == null) throw new ArgumentNullException(nameof(storageAreaDto));

            storageArea.UpdateOcuppancy(new Ocuppancy(storageAreaDto.Ocuppancy));
            storageArea.UpdateStorageType(StorageType.FromString(storageAreaDto.StorageType));
            storageArea.UpdateCapacity(new Capacity(storageAreaDto.Capacity));
            storageArea.UpdateLocation(new Location(storageAreaDto.Location));
            storageArea.UpdateRows(new Rows(storageAreaDto.Rows));
            storageArea.UpdateBays(new Bays(storageAreaDto.Bays));
            storageArea.UpdateTiers(new Tiers(storageAreaDto.Tiers));
           
            var containerList = containers?.ToList() ?? new List<Container>();

            // Only update containers if the caller provided any; this prevents clearing existing containers when the user doesn't supply them.
            if (containerList.Count > 0)
            {
                storageArea.UpdateContainers(containerList);
            }

            return storageArea;
        }

        /// <summary>
        /// Converts a StorageAreaDto to a StorageArea domain entity using the factory.
        /// </summary>
        public StorageArea ToDomain(StorageAreaDto dto, List<Container> containers)
        {
            if (dto == null) throw new ArgumentNullException(nameof(dto));

            var storageArea = _storageAreaFactory.NewStorageArea(
                new StorageId(dto.StorageId),
                new Ocuppancy(dto.Ocuppancy),
                StorageType.FromString(dto.StorageType),
                new Capacity(dto.Capacity),
                new Location(dto.Location),
                new Rows(dto.Rows),
                new Bays(dto.Bays),
                new Tiers(dto.Tiers),
                containers 
            );

            return storageArea;
        }
    }
}
