using System.Runtime.InteropServices.JavaScript;
using DataModel.Mapper;
using Domain.Model.Vessel.Entities;
using Domain.Repository;

namespace Application.Services;

using DataModel.DTO;



public class VesselService {

    private readonly IVesselRepository _vesselRepository;
    
    private readonly VesselMapper _vesselMapper;

    public VesselService(IVesselRepository vesselRepository) {
        _vesselRepository = vesselRepository;
    }

 
    public async Task<VesselDto?> getVesselByImoAsync(string imo)
    {
        Vessel? vessel = await _vesselRepository.queriesVesselByIMO(imo);

        if (vessel == null)
            return null;

        VesselDto vesselDTO = _vesselMapper.ToDTO(vessel);

        return vesselDTO;
    }
    
    public async Task<bool> createUpdAsync(VesselDto vesselDto)
    {
        if (validateVessel(vesselDto))
        {
            Vessel vessel = _vesselMapper.ToDomain(vesselDto);
            Vessel? existingVessel = await _vesselRepository.checkVesselExist(vessel);
            return await _vesselRepository.createUpdVessel(vessel, existingVessel)?? false;
        }
            return false;
    }

    public Boolean validateVessel(VesselDto vesselDTO) {
        if (vesselDTO == null) {
            return false;
        }
        else
        {
            return true;
        }
    }
    


}