using DataModel.Mapper;
using Domain.Model.Vessel.Entities;
using Domain.Repository;

namespace Application.Services;

using DataModel.DTO;



public class VesselService {

    private readonly IVesselRepository _vesselRepository;
    
    private readonly VesselMapper _vesselMapper;

    public VesselService(IVesselRepository vesselRepository, VesselMapper vesselMapper) {
        _vesselRepository = vesselRepository;
        _vesselMapper = vesselMapper;
    }

    
    public async Task<IEnumerable<VesselDto?>> GetAllVtAsync()
    {
        IEnumerable<Vessel> vessels = await _vesselRepository.GetAllVtList();

        IEnumerable<VesselDto?> vesselsDto = _vesselMapper.ToDtoList(vessels);

        return vesselsDto;
    }
    
    public async Task<VesselDto?> GetVesselByImoAsync(string imo)
    {
        Vessel? vessel = await _vesselRepository.QueriesVesselByImo(imo);

        if (vessel == null)
            return null;

        VesselDto vesselDto = _vesselMapper.ToDto(vessel);

        return vesselDto;
    }
    
    public async Task<VesselDto?> GetVesselByNameAsync(string imo)
    {
        Vessel? vessel = await _vesselRepository.QueriesVesselByImo(imo);

        if (vessel == null)
            return null;

        VesselDto vesselDto = _vesselMapper.ToDto(vessel);

        return vesselDto;
    }
    
    public async Task<VesselDto?> GetVesselByOpAsync(string imo)
    {
        Vessel? vessel = await _vesselRepository.QueriesVesselByImo(imo);

        if (vessel == null)
            return null;

        VesselDto vesselDto = _vesselMapper.ToDto(vessel);

        return vesselDto;
    }
    
    public async Task<bool> CreateUpdAsync(VesselDto vesselDto)
    {
        if (ValidateVessel(vesselDto))
        {
            Vessel vessel = _vesselMapper.ToDomain(vesselDto);
            Vessel? existingVessel = await _vesselRepository.CheckVesselExist(vessel);
            return await _vesselRepository.CreateUpdVessel(vessel, existingVessel)?? false;
        }
            return false;
    }

    public Boolean ValidateVessel(VesselDto vesselDto) {
        if (vesselDto == null) {
            return false;
        }
        else
        {
            return true;
        }
    }
    


}