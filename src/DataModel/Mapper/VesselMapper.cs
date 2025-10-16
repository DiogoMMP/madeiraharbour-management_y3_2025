using DataModel.Model;
using Domain.Factories;
using Domain.Model.Vessel.Entities;
using DataModel.DTO;

namespace DataModel.Mapper;

public class VesselMapper
{
    private readonly IVesselFactory _vesselFactory;


    public VesselMapper(IVesselFactory vesselFactory)
    {
        _vesselFactory = vesselFactory;
    }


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
    
    public bool UpdateDataModel(VesselModel vesselModel, VesselModel vesselDomain)
    {
        vesselModel.VesselName = vesselDomain.VesselName;
        vesselModel.IMO = vesselDomain.IMO;
        return true;
    }

}