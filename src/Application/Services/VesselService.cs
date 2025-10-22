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
    
  public async Task<bool> UpdAsync(string vesselImo, VesselDto vesselDto, List<string> errorMessages)
    {
        ValidateVesselUpd(vesselImo, vesselDto, errorMessages);
        
        if (errorMessages.Any())
            return false;
        
        // Update the domain object with DTO values
        Vessel vessel = _vesselMapper.ToDomain(vesselDto);
        Vessel? vesselUpd = (await _vesselRepository.UpdateVessel(vessel, errorMessages));
        if (vesselUpd != null)
        {
            return false;
        }
        return true;
    }

    public async Task<(bool IsSuccess, VesselDto? VesselDTO, List<string> ErrorMessages)> CreateAsync(VesselDto vesselDto)
    {
        var errorMessages = new List<string>();

        ValidateVesselCreate(vesselDto, errorMessages);
  
        if (errorMessages.Any())
        {
            return (false, null, errorMessages);
        }
        try
        {
            Vessel vessel = _vesselMapper.ToDomain(vesselDto);
            Vessel? createdVessel = await _vesselRepository.AddVessel(vessel);
            VesselDto? createdVesselDto = createdVessel != null ? _vesselMapper.ToDto(createdVessel) : null;
            return (true, createdVesselDto, errorMessages);

        }
        catch (Exception e)
        {
            errorMessages.Add($"An error occurred while creating the vessel type: {e.Message}");
            return (false, null, errorMessages);
        } 
    }

    public async void ValidateVesselUpd(string vesselImo, VesselDto vesselDto, List<string> errorMessages)
    {
        Vessel? existing =  await _vesselRepository.QueriesVesselByImo(vesselImo);
        if (existing == null)
        {
            errorMessages.Add("Not found");
            return;
        }

        Vessel? nameOwner = await _vesselRepository.QueriesVesselByImo(vesselDto.IMO);
        if (nameOwner != null && nameOwner.Id != existing.Id)
        {
            errorMessages.Add($"A vessel with the IMO '{vesselDto.IMO}' already exists.");
        }

        if (vesselDto.IMO != vesselImo)
        {
            Vessel? idOwner =  await _vesselRepository.QueriesVesselByName(vesselDto.IMO);
            if (idOwner != null && idOwner.Id != existing.Id)
            {
                errorMessages.Add($"A vessel with the IMO '{vesselDto.IMO}' already exists.");
            }
        }
    }

    public async void ValidateVesselCreate(VesselDto? vesselDto, List<string> errorMessages)
    {
        if (await _vesselRepository.QueriesVesselByName(vesselDto!.IMO ) != null)
        {
            errorMessages.Add($"A vessel with the name '{vesselDto.IMO}' already exists.");
        }

    }
}