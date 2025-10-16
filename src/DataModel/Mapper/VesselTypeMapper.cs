using DataModel.Model;
using Domain.Factories;
using Domain.Model.Shared;
using Domain.Model.VesselType.Entities;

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
    /// <param name="vesselTypeDataModel"> The VesselTypeDataModel to convert. </param>
    /// <returns> The corresponding VesselType domain entity, or null if the data is invalid. </returns>
    public VesselType? ToDomain(VesselTypeDataModel vesselTypeDataModel)
    {
        try
        {
            Name vesselTypeName = new Name(vesselTypeDataModel.VesselTypeName);
            Description description = new Description(vesselTypeDataModel.Description);
            Capacity capacity = new Capacity(vesselTypeDataModel.Capacity);
            Rows maxRows = new Rows(vesselTypeDataModel.MaxRows);
            Bays maxBays = new Bays(vesselTypeDataModel.MaxBays);
            Tiers maxTiers = new Tiers(vesselTypeDataModel.MaxTiers);
            
            VesselType vesselType = _vesselTypeFactory.NewVesselType(vesselTypeName, description, capacity, maxRows, maxBays, maxTiers);

            vesselType.Id = vesselTypeDataModel.Id;

            return vesselType;
        }
        catch (ArgumentException ex)
        {
            // Log and return null so the caller can decide how to handle invalid records
            Console.WriteLine($"VesselTypeMapper.ToDomain: invalid data for VesselTypeDataModel (Id={vesselTypeDataModel.Id}): {ex.Message}");
            return null;
        }
    }
    
    /// <summary>
    /// Converts a collection of VesselTypeDataModel instances to a collection of VesselType domain entities.
    /// </summary>
    /// <param name="vesselTypeDataModels"> The collection of VesselTypeDataModel instances to convert. </param>
    /// <returns> The corresponding collection of VesselType domain entities. </returns>
    public IEnumerable<VesselType> ToDomain(IEnumerable<VesselTypeDataModel> vesselTypeDataModels)
    {

        List<VesselType> vesselTypes = new List<VesselType>();

        foreach (VesselTypeDataModel vesselTypeDataModel in vesselTypeDataModels)
        {
            VesselType? vesselType = ToDomain(vesselTypeDataModel);

            if (vesselType != null)
            {
                vesselTypes.Add(vesselType);
            }
            else
            {
                Console.WriteLine($"VesselTypeMapper.ToDomain: skipped invalid VesselTypeDataModel with Id={vesselTypeDataModel.Id}");
            }
        }

        return vesselTypes.AsEnumerable();
    }
    
    /// <summary>
    /// Converts a VesselType domain entity to a VesselTypeDataModel.
    /// </summary>
    /// <param name="vesselType"> The VesselType domain entity to convert. </param>
    /// <returns> The corresponding VesselTypeDataModel. </returns> 
    public VesselTypeDataModel ToDataModel(VesselType vesselType)
    {
        string vesselTypeName = vesselType.GetVesselTypeName().Value;
        string description = vesselType.GetDescription().Value;
        int capacity = vesselType.GetCapacity().Value;
        int maxRows = vesselType.GetMaxRows().Value;
        int maxBays = vesselType.GetMaxBays().Value;
        int maxTiers = vesselType.GetMaxTiers().Value;
        
        VesselTypeDataModel vesselTypeDataModel = new VesselTypeDataModel(vesselTypeName, description, capacity, maxRows, maxBays, maxTiers);

        return vesselTypeDataModel;
    }
    
    /// <summary>
    /// Updates an existing VesselTypeDataModel with data from a VesselType domain entity.
    /// </summary>
    /// <param name="vesselTypeDataModel"> The VesselTypeDataModel to update. </param>
    /// <param name="vesselType"> The VesselType domain entity with updated information. </param>
    /// <returns> True if the update was successful; otherwise, false. </returns>
    public bool UpdateDataModel(VesselTypeDataModel vesselTypeDataModel, VesselType vesselType)
    {
        vesselTypeDataModel.VesselTypeName = vesselType.GetVesselTypeName().Value;
        vesselTypeDataModel.Description = vesselType.GetDescription().Value;
        vesselTypeDataModel.Capacity = vesselType.GetCapacity().Value;
        vesselTypeDataModel.MaxRows = vesselType.GetMaxRows().Value;
        vesselTypeDataModel.MaxBays = vesselType.GetMaxBays().Value;
        vesselTypeDataModel.MaxTiers = vesselType.GetMaxTiers().Value;
        
        return true;
    }

}