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
            Vessel vesselDomain = _vesselFactory.NewVessel(vesselModel.IMO, vesselModel.VesselName, vesselModel.Size);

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
    
    public Vessel ToDomain(VesselDto vesselDto)
    {
        Vessel vessel = new Vessel(vesselDto.IMO, vesselDto.VesselName, vesselDto.Size);

        return vessel;
    }
    
    public VesselModel ToDataModel(Vessel vessel)
    {
        VesselModel vesselDataModel = new VesselModel(vessel);

        return vesselDataModel;
    }
    
    public VesselModel? ToDataModelNull(Vessel? vessel)
    {
        if (vessel == null)
        {
            return null;
        }
        VesselModel vesselDataModel = new VesselModel(vessel);

        return vesselDataModel;
    }
    public VesselDto ToDto(Vessel? vessel)
    {
        if (vessel == null) throw new ArgumentNullException(nameof(vessel));

        VesselDto vesselDto = new VesselDto(vessel.GetVesselImo().Value, vessel.GetVesselName().Value, vessel.GetVesselSize().teuValue);

        return vesselDto;
    }
    
    public bool UpdateDataModel(VesselModel vesselModel, VesselModel vesselDomain)
    {
        vesselModel.VesselName = vesselDomain.VesselName;
        vesselModel.IMO = vesselDomain.IMO;
        vesselModel.Size = vesselDomain.Size;
        return true;
    }

}