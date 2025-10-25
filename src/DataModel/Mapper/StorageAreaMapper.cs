using DataModel.DTO;
using DataModel.Model;
using Domain.Factories;
using Domain.Model.StorageArea.Entities;
using Domain.Model.StorageArea.ValueObjects;
using Domain.Model.Container.Entities;
using Domain.Model.Shared;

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
                StorageArea? storageArea = ToDomain(storageAreaModel);
                if (storageArea != null) storageAreas.Add(storageArea);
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
            StorageAreaModel storageAreaModel = new StorageAreaModel(storageArea, containerModels);

            return storageAreaModel;
        }

        /// <summary>
        /// Converts a StorageArea domain entity to a StorageAreaDto.
        /// </summary>
        public StorageAreaDto ToDto(StorageArea storageArea)
        {
            if (storageArea == null) throw new ArgumentNullException(nameof(storageArea));
            
            List<string> containers = new List<string>();
            foreach (var container in storageArea.Containers)
            {
                containers.Add(container.ContainerId.Value);
            }

            return new StorageAreaDto(storageArea.StorageId.Value, storageArea.Ocuppancy.Value,
                storageArea.StorageType.Value.ToString(), storageArea.Capacity.Value,
                storageArea.Location.Value, storageArea.Rows.Value, storageArea.Bays.Value, storageArea.Tiers.Value,
                containers);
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
           
            var containerList = containers.ToList();
            
            storageArea.UpdateContainers(containerList);

            return storageArea;
        }

        /// <summary>
        /// Converts a StorageAreaDto to a StorageArea domain entity using the factory.
        /// </summary>
        public StorageArea ToDomain(StorageAreaDto dto, List<Container> containers)
        {
            if (dto == null) throw new ArgumentNullException(nameof(dto));

            return _storageAreaFactory.NewStorageArea(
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
        }
    }
}
