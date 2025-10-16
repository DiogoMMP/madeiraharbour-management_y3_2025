using DataModel.Model;
using Domain.Factories;
using Domain.Model.Vessel.Entities;
using DataModel.DTO;

namespace DataModel.Mapper;

/// <summary>
/// Mapper class for converting between QualificationDataModel and Qualification domain entity.
/// </summary>
public class VesselMapper
{
    private readonly IVesselFactory _vesselFactory;

    /// <summary>
    /// Constructor injection of the QualificationFactory.
    /// </summary>
    /// <param name="qualificationFactory">
    /// The factory used to create Qualification domain entities.
    /// </param>
    public VesselMapper(IVesselFactory vesselFactory)
    {
        _vesselFactory = vesselFactory;
    }

    /// <summary>
    /// Maps a QualificationDataModel to a Qualification domain entity.
    /// Returns null if the data model contains invalid values (for example invalid name) so callers can handle missing/invalid records.
    /// </summary>
    /// <param name="qualDm">
    /// QualificationDataModel to be made into a domain entity.
    /// </param> 
    /// <returns>
    /// The resulting Qualification domain entity, or null when mapping failed due to invalid data.
    /// </returns> 
    public Vessel? ToDomain(VesselModel vesselModel)
    {
        try
        {
            Vessel vesselDomain = _vesselFactory.NewVessel(vesselModel.IMO ?? string.Empty, vesselModel.VesselName ?? string.Empty);

            vesselDomain.Id = vesselModel.Id;

            return vesselDomain;
        }
        catch (ArgumentException ex)
        {
            // Log and return null so the caller can decide how to handle invalid records
            Console.WriteLine($"QualificationMapper.ToDomain: invalid data for QualificationDataModel (Id={vesselModel.Id}): {ex.Message}");
            return null;
        }
    }


    /// <summary>
    /// Maps a Qualification domain entity to a QualificationDataModel.
    /// </summary>
    /// <param name="qual">
    /// Qualification domain entity to be made into a data model.
    /// </param> 
    /// <returns>
    /// The resulting QualificationDataModel.
    /// </returns> 
    public VesselModel ToDataModel(Vessel vessel)
    {
        VesselModel vesselDataModel = new VesselModel(vessel);

        return vesselDataModel;
    }
    
    public static VesselDto ToDTO(Vessel? vessel)
    {
        if (vessel == null) throw new ArgumentNullException(nameof(vessel));

        VesselDto vesselDto = new VesselDto(vessel.GetVesselIMO(), vessel.GetVesselName());

        return vesselDto;
    }


    /// <summary>
    /// Updates an existing QualificationDataModel with data from a Qualification domain entity.
    /// </summary>
    /// <param name="qualificationDataModel">
    /// The existing QualificationDataModel to be updated.
    /// </param> 
    /// <param name="qualificationDomain">
    /// The Qualification domain entity providing the updated data.
    /// </param> 
    /// <returns>
    /// True if the update was successful, otherwise false.
    /// </returns> 
    public bool UpdateDataModel(VesselModel vesselModel, Vessel vesselDomain)
    {
        vesselModel.VesselName = vesselDomain.GetVesselName();
        vesselModel.IMO = vesselDomain.GetVesselIMO();
        return true;
    }

}