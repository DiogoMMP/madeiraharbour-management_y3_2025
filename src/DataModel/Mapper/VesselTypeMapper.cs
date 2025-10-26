using DataModel.Model;
using Domain.Factories;
using Domain.Model.Shared;
using Domain.Model.VesselType.Entities;
using Domain.Model.VesselType.ValueObjects;
using VesselTypeDTO = DataModel.DTO.VesselTypeDTO;

namespace DataModel.Mapper
{
    /// <summary>
    /// Mapper class for converting between VesselType domain entities, data models, and DTOs.
    /// </summary>
    public class VesselTypeMapper
    {
        /// <summary>
        /// Factory for creating VesselType domain entities.
        /// </summary>
        private readonly IVesselTypeFactory _vesselTypeFactory;

        /// <summary>
        /// Constructor for VesselTypeMapper.
        /// </summary>
        /// <param name="vesselTypeFactory">Factory for creating VesselType domain entities.</param>
        public VesselTypeMapper(IVesselTypeFactory vesselTypeFactory)
        {
            _vesselTypeFactory = vesselTypeFactory;
        }

        /// <summary>
        /// Converts a VesselTypeModel to a VesselType domain entity.
        /// </summary>
        /// <param name="vesselTypeModel">The VesselTypeModel to convert.</param>
        /// <returns>The corresponding VesselType domain entity, or null if the data is invalid.</returns>
        public VesselType? ToDomain(VesselTypeModel? vesselTypeModel)
        {
            if (vesselTypeModel == null) return null;
            if (vesselTypeModel == null)
                throw new ArgumentNullException(nameof(vesselTypeModel), "VesselTypeModel is null when mapping to domain.");

            // Normalize and validate string properties to avoid NullReferenceException inside value objects
            var name = vesselTypeModel.VesselTypeName ?? string.Empty;
            var desc = vesselTypeModel.Description ?? string.Empty;

            if (string.IsNullOrWhiteSpace(name))
                throw new ArgumentException("VesselTypeModel.VesselTypeName is null or empty", nameof(vesselTypeModel));

            VesselTypeName vesselTypeName = new VesselTypeName(name);
            Description description = new Description(desc);
            Capacity capacity = new Capacity(vesselTypeModel.Capacity);
            Rows maxRows = new Rows(vesselTypeModel.MaxRows);
            Bays maxBays = new Bays(vesselTypeModel.MaxBays);
            Tiers maxTiers = new Tiers(vesselTypeModel.MaxTiers);

            VesselType vesselType = _vesselTypeFactory.NewVesselType(vesselTypeName, description, capacity, maxRows, maxBays, maxTiers);
            vesselType.Id = vesselTypeModel.Id;

            return vesselType;
        }

        /// <summary>
        /// Converts a VesselTypeDTO to a VesselType domain entity.
        /// </summary>
        /// <param name="vesselTypeDto">The DTO to convert.</param>
        /// <returns>The corresponding VesselType domain entity.</returns>
        public VesselType ToDomain(VesselTypeDTO vesselTypeDto)
        {
            VesselTypeName vesselTypeName = new VesselTypeName(vesselTypeDto.VesselTypeName);
            Description description = new Description(vesselTypeDto.Description);
            Capacity capacity = new Capacity(vesselTypeDto.Capacity);
            Rows maxRows = new Rows(vesselTypeDto.MaxRows);
            Bays maxBays = new Bays(vesselTypeDto.MaxBays);
            Tiers maxTiers = new Tiers(vesselTypeDto.MaxTiers);

            return _vesselTypeFactory.NewVesselType(vesselTypeName, description, capacity, maxRows, maxBays, maxTiers);
        }


        /// <summary>
        /// Converts a VesselTypeDTO to a VesselType domain entity.
        /// </summary>
        /// <param name="vesselType"></param>
        /// <param name="vesselTypeDto">The DTO to convert.</param>
        /// <returns>The corresponding VesselType domain entity.</returns>
        public VesselType UpdateToDomain(VesselType vesselType ,VesselTypeDTO vesselTypeDto)
        {
            vesselType.UpdateVesselTypeName(new VesselTypeName(vesselTypeDto.VesselTypeName));
            vesselType.UpdateDescription( new Description( vesselTypeDto.Description));
            vesselType.UpdateCapacity(new Capacity( vesselTypeDto.Capacity));
            vesselType.UpdateMaxRows(new Rows( vesselTypeDto.MaxRows));
            vesselType.UpdateMaxBays(new Bays( vesselTypeDto.MaxBays));
            vesselType.UpdateMaxTiers(new Tiers( vesselTypeDto.MaxTiers));

            return vesselType;
        }

        /// <summary>
        /// Converts a collection of VesselTypeModels to a list of VesselType domain entities.
        /// </summary>
        /// <param name="vesselTypeModels">The collection of VesselTypeModels.</param>
        /// <returns>A list of VesselType domain entities.</returns>
        public List<VesselType?> ToDomainList(IEnumerable<VesselTypeModel?> vesselTypeModels)
        {
            if (vesselTypeModels == null)
                throw new ArgumentNullException(nameof(vesselTypeModels));

            return vesselTypeModels
                .Select(vm => ToDomain(vm))
                .Where(v => v is not null)
                .ToList();
        }

        /// <summary>
        /// Converts a VesselType domain entity to a VesselTypeModel or returns null if the entity is null.
        /// </summary>
        /// <param name="vesselType">The domain entity.</param>
        /// <returns>The corresponding VesselTypeModel or null.</returns>
        public VesselTypeModel? ToDataModelNull(VesselType? vesselType)
        {
            if (vesselType == null) return null;

            return new VesselTypeModel(
                vesselType.VesselTypeName.Value,
                vesselType.Description.Value,
                vesselType.Capacity.Value,
                vesselType.MaxRows.Value,
                vesselType.MaxBays.Value,
                vesselType.MaxTiers.Value
            );
        }

        /// <summary>
        /// Converts a VesselType domain entity to a VesselTypeModel.
        /// </summary>
        /// <param name="vesselType">The domain entity.</param>
        /// <returns>The corresponding VesselTypeModel.</returns>
        public VesselTypeModel ToDataModel(VesselType vesselType)
        {
            return new VesselTypeModel(
                vesselType.VesselTypeName.Value,
                vesselType.Description.Value,
                vesselType.Capacity.Value,
                vesselType.MaxRows.Value,
                vesselType.MaxBays.Value,
                vesselType.MaxTiers.Value
            );
        }

        /// <summary>
        /// Converts a VesselType domain entity to a DTO.
        /// </summary>
        /// <param name="vesselType">The domain entity.</param>
        /// <returns>The corresponding VesselTypeDTO.</returns>
        public VesselTypeDTO ToDto(VesselType? vesselType)
        {
            if (vesselType == null) throw new ArgumentNullException(nameof(vesselType));

            return new VesselTypeDTO(
                vesselType.VesselTypeName.Value,
                vesselType.Description.Value,
                vesselType.Capacity.Value,
                vesselType.MaxRows.Value,
                vesselType.MaxBays.Value,
                vesselType.MaxTiers.Value
            );
        }

        /// <summary>
        /// Converts a collection of VesselType domain entities to a list of DTOs.
        /// </summary>
        /// <param name="vesselTypes">The collection of domain entities.</param>
        /// <returns>A list of VesselTypeDTOs.</returns>
        public List<VesselTypeDTO> ToDtoList(IEnumerable<VesselType?> vesselTypes)
        {
            if (vesselTypes == null)
                throw new ArgumentNullException(nameof(vesselTypes));

            return vesselTypes.Select(v => ToDto(v)).ToList();
        }

        /// <summary>
        /// Updates an existing VesselTypeModel with values from another VesselTypeModel.
        /// </summary>
        /// <param name="updVesselTypeModel">The model to update.</param>
        /// <param name="vesselTypeModel">The model with updated values.</param>
        /// <returns>The updated VesselTypeModel.</returns>
        public VesselTypeModel UpdateDataModel(VesselTypeModel updVesselTypeModel, VesselTypeModel vesselTypeModel)
        {
            updVesselTypeModel.VesselTypeName = vesselTypeModel.VesselTypeName;
            updVesselTypeModel.Description = vesselTypeModel.Description;
            updVesselTypeModel.Capacity = vesselTypeModel.Capacity;
            updVesselTypeModel.MaxRows = vesselTypeModel.MaxRows;
            updVesselTypeModel.MaxBays = vesselTypeModel.MaxBays;
            updVesselTypeModel.MaxTiers = vesselTypeModel.MaxTiers;

            return updVesselTypeModel;
        }
    }
}
