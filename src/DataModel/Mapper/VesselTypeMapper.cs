using DataModel.Model;
using Domain.Factories;
using Domain.Model.Shared;
using Domain.Model.VesselType.Entities;
using VesselTypeDTO = DataModel.DTO.VesselTypeDTO;

namespace DataModel.Mapper;

/// <summary>
/// Mapper class for converting between VesselType domain entities and VesselType data models.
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
    /// <param name="vesselTypeFactory"> Factory for creating VesselType domain entities. </param>  
    public VesselTypeMapper(IVesselTypeFactory vesselTypeFactory)
    {
        _vesselTypeFactory = vesselTypeFactory;
    }
    
    /// <summary>
    /// Converts a VesselTypeDataModel to a VesselType domain entity.
    /// </summary>
    /// <param name="vesselTypeModel"> The VesselTypeDataModel to convert. </param>
    /// <returns> The corresponding VesselType domain entity, or null if the data is invalid. </returns>
    public VesselType? ToDomain(VesselTypeModel? vesselTypeModel)
    {
        try
        {
            if (vesselTypeModel != null)
            {
                Name vesselTypeName = new Name(vesselTypeModel.VesselTypeName);
                Description description = new Description(vesselTypeModel.Description);
                Capacity capacity = new Capacity(vesselTypeModel.Capacity);
                Rows maxRows = new Rows(vesselTypeModel.MaxRows);
                Bays maxBays = new Bays(vesselTypeModel.MaxBays);
                Tiers maxTiers = new Tiers(vesselTypeModel.MaxTiers);
            
                VesselType vesselType = _vesselTypeFactory.NewVesselType(vesselTypeName, description, capacity, maxRows, maxBays, maxTiers);

                vesselType.Id = vesselTypeModel.Id;

                return vesselType;
            }
        }
        catch (ArgumentException ex)
        {
            // Log and return null so the caller can decide how to handle invalid records
            if (vesselTypeModel != null)
                Console.WriteLine(
                    $"VesselTypeMapper.ToDomain: invalid data for VesselTypeDataModel (Id={vesselTypeModel.Id}): {ex.Message}");
            return null;
        }

        return null;
    }
   
    
    
    public List<VesselType> ToDomainList(IEnumerable<VesselTypeModel?> vesselTypeModels)
    {
        if (vesselTypeModels == null)
            throw new ArgumentNullException(nameof(vesselTypeModels));

        return vesselTypeModels
            .Select(vm => ToDomain(vm))
            .Where(v => v is not null)!
            .ToList()!;
    }
    
    
    public VesselType? ToDomain(VesselTypeDTO vesselTypeDto)
    {
        Name vesselTypeName = new Name(vesselTypeDto.VesselTypeName);
        Description description = new Description(vesselTypeDto.Description);
        Capacity capacity = new Capacity(vesselTypeDto.Capacity);
        Rows maxRows = new Rows(vesselTypeDto.MaxRows);
        Bays maxBays = new Bays(vesselTypeDto.MaxBays);
        Tiers maxTiers = new Tiers(vesselTypeDto.MaxTiers);
        
        VesselType vesselType = _vesselTypeFactory.NewVesselType(vesselTypeName, description, capacity, maxRows, maxBays, maxTiers);

        return vesselType;
    }
    
    public VesselTypeModel? ToDataModelNull(VesselType? vesselType)
    {
        if (vesselType == null) return null;
        VesselTypeModel vesselTypeDataModel = new VesselTypeModel(vesselType.VesselTypeName.Value,
            vesselType.Description.Value,
            vesselType.Capacity.Value,
            vesselType.MaxRows.Value,
            vesselType.MaxBays.Value,
            vesselType.MaxTiers.Value);

        return vesselTypeDataModel;
    }
    
    /// <summary>
    /// Converts a collection of VesselTypeDataModels to a collection of VesselType domain entities.
    /// </summary>
    /// <param name="vesselTypesModel"> The collection of VesselTypeDataModels to convert. </param>
    /// <returns> The corresponding collection of VesselType domain entities. </returns>
    public IEnumerable<VesselType> ToDomain(IEnumerable<VesselTypeModel> vesselTypesModel)
    {
        var vesselTypesDomain = new List<VesselType>();

        foreach (var vesselTypeModel in vesselTypesModel)
        {
            VesselType vesselTypeDomain = ToDomain(vesselTypeModel);
            vesselTypesDomain.Add(vesselTypeDomain);
        }

        return vesselTypesDomain;
    }
    
    public VesselTypeModel ToDataModel(VesselType vesselType)
    {
        VesselTypeModel vesselTypeDataModel = new VesselTypeModel(vesselType.VesselTypeName.Value,
            vesselType.Description.Value,
            vesselType.Capacity.Value,
            vesselType.MaxRows.Value,
            vesselType.MaxBays.Value,
            vesselType.MaxTiers.Value);

        return vesselTypeDataModel;
    }
    public VesselTypeDTO ToDto(VesselType? vesselType)
    {
        if (vesselType == null) throw new ArgumentNullException(nameof(vesselType));

        VesselTypeDTO vesselTypeDto = new VesselTypeDTO(vesselType.VesselTypeName.Value,
            vesselType.Description.Value,
            vesselType.Capacity.Value,
            vesselType.MaxRows.Value,
            vesselType.MaxBays.Value,
            vesselType.MaxTiers.Value);

        return vesselTypeDto;
    }
    
    public List<VesselTypeDTO> ToDtoList(IEnumerable<VesselType?> vesselTypes)
    {
        if (vesselTypes == null) 
            throw new ArgumentNullException(nameof(vesselTypes));

        return vesselTypes.Select(v => ToDto(v)).ToList();
    }
    
    public Task UpdateDataModel(VesselTypeModel updVesselTypeModel, VesselTypeModel vesselTypeModel)
    {
        updVesselTypeModel.VesselTypeName = vesselTypeModel.VesselTypeName;
        updVesselTypeModel.Description = vesselTypeModel.Description;
        updVesselTypeModel.Capacity = vesselTypeModel.Capacity;
        updVesselTypeModel.MaxRows = vesselTypeModel.MaxRows;
        updVesselTypeModel.MaxBays = vesselTypeModel.MaxBays;
        updVesselTypeModel.MaxTiers = vesselTypeModel.MaxTiers;
        
        return Task.CompletedTask;
    }

}