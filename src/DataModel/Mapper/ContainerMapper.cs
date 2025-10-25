using DataModel.DTO;
using DataModel.Model;
using Domain.Factories;
using Domain.Model.Container.Entities;
using Domain.Model.Container.ValueObjects;
using Domain.Model.Shared;
using System;
using System.Collections.Generic;
using System.Linq;
using Domain.Model.StorageArea.Entities;

namespace DataModel.Mapper
{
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
        public Container ToDomain(ContainerModel model)
        {
            if (model == null) throw new ArgumentNullException(nameof(model));

            var container = _containerFactory.NewContainer(
                new ContainerId(model.ContainerId),
                new Cargo(model.CargoTeu),
                CargoType.FromString(model.CargoType),
                new Description(model.Description),
                new Rows(model.Row),
                new Bays(model.Bay),
                new Tiers(model.Tier),
                new Size(model.SizeTeu)
            );

            return container;
        }

        /// <summary>
        /// Converts a list of ContainerModel to domain entities.
        /// </summary>
        public IEnumerable<Container> ToDomain(IEnumerable<ContainerModel> models)
        {
            if (models == null) throw new ArgumentNullException(nameof(models));
            return models.Select(ToDomain).ToList();
        }

        /// <summary>
        /// Converts a Container domain entity to a ContainerModel.
        /// </summary>
        public ContainerModel ToDataModel(Container entity)
        {
            if (entity == null) throw new ArgumentNullException(nameof(entity));
            return new ContainerModel(entity);
        }

        /// <summary>
        /// Converts a list of Container domain entities to ContainerModels.
        /// </summary>
        public IEnumerable<ContainerModel> ToDataModel(IEnumerable<Container> entities)
        {
            if (entities == null) throw new ArgumentNullException(nameof(entities));
            return entities.Select(ToDataModel).ToList();
        }

        /// <summary>
        /// Converts a Container domain entity to a ContainerDTO.
        /// </summary>
        public ContainerDTO ToDto(Container entity)
        {
            if (entity == null) throw new ArgumentNullException(nameof(entity));

            return new ContainerDTO(
                entity.GetContainerId().ToString(),
                entity.GetCargo().Teu,
                entity.GetCargoType().ToString(),
                entity.GetDescription().ToString(),
                entity.GetRow().Value,
                entity.GetBay().Value,
                entity.GetTier().Value,
                entity.GetSize().teuValue
            );
        }

        /// <summary>
        /// Converts a list of Container domain entities to ContainerDTOs.
        /// </summary>
        public IEnumerable<ContainerDTO> ToDto(IEnumerable<Container> entities)
        {
            if (entities == null) throw new ArgumentNullException(nameof(entities));
            return entities.Select(ToDto).ToList();
        }

        /// <summary>
        /// Updates a Container domain entity from a ContainerDTO.
        /// </summary>
        public Container UpdateToDomain(Container entity, ContainerDTO dto)
        {
            if (entity == null) throw new ArgumentNullException(nameof(entity));
            if (dto == null) throw new ArgumentNullException(nameof(dto));

            entity.UpdateLocation(new Rows(dto.Row), new Bays(dto.Bay), new Tiers(dto.Tier));
            entity.UpdateDescription(new Description(dto.Description));
            entity.UpdateCargoType( CargoType.FromString(dto.CargoType));

            var newCargo = new Cargo(dto.CargoTeu);
            entity.TryUpdateCargo(newCargo, out _);

            return entity;
        }

        /// <summary>
        /// Updates a ContainerModel from a Container domain entity.
        /// </summary>
        public ContainerModel UpdateDataModel(ContainerModel model, Container entity)
        {
            if (model == null) throw new ArgumentNullException(nameof(model));
            if (entity == null) throw new ArgumentNullException(nameof(entity));

            model.ContainerId = entity.GetContainerId().ToString();
            model.CargoTeu = entity.GetCargo().Teu;
            model.CargoType = entity.GetCargoType().ToString();
            model.Description = entity.GetDescription().ToString();
            model.Row = entity.GetRow().Value;
            model.Bay = entity.GetBay().Value;
            model.Tier = entity.GetTier().Value;
            model.SizeTeu = entity.GetSize().teuValue;

            return model;
        }

        /// <summary>
        /// Converts a ContainerDTO to a Container domain entity.
        /// </summary>
        public Container ToDomain(ContainerDTO dto)
        {
            if (dto == null) throw new ArgumentNullException(nameof(dto));

            return _containerFactory.NewContainer(
                new ContainerId(dto.ContainerId),
                new Cargo(dto.CargoTeu),
                CargoType.FromString(dto.CargoType),
                new Description(dto.Description),
                new Rows(dto.Row),
                new Bays(dto.Bay),
                new Tiers(dto.Tier),
                new Size(dto.SizeTeu)
            );
        }
    }
}
