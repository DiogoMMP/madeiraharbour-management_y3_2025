using DataModel.Mapper;
using Domain.Model.VesselType.Entities;
using Domain.Repository;

namespace Application.Services;

using DataModel.DTO;



public class VesselTypeService
{

    private readonly IVesselTypeRepository _vesselTypeRepository;

    private readonly VesselTypeMapper _vesselTypeMapper;

    public VesselTypeService(IVesselTypeRepository vesselTypeRepository, VesselTypeMapper vesselTypeMapper)
    {
        _vesselTypeRepository = vesselTypeRepository;
        _vesselTypeMapper = vesselTypeMapper;
    }


    public async Task<IEnumerable<VesselTypeDTO?>> GetAll()
    {
        IEnumerable<VesselType> vesselTypes = await _vesselTypeRepository.GetVesselTypesAsync();

        IEnumerable<VesselTypeDTO?> vesselTypesDto = _vesselTypeMapper.ToDtoList(vesselTypes);

        return vesselTypesDto;
    }

    public async Task<VesselTypeDTO?> GetVesselTypeByNameAsync(string vesselName)
    {
        VesselType? vesselType = await _vesselTypeRepository.QueriesVesselTypeByName(vesselName);

        if (vesselType == null)
            return null;

        VesselTypeDTO vesselTypeDto = _vesselTypeMapper.ToDto(vesselType);

        return vesselTypeDto;
    }

    public async Task<VesselTypeDTO?> GetVesselTypeByDescAsync(string vesselTypeDesc)
    {
        VesselType? vesselType = await _vesselTypeRepository.QueriesVesselTypeByDesc(vesselTypeDesc);

        if (vesselType == null)
            return null;

        VesselTypeDTO vesselTypeDto = _vesselTypeMapper.ToDto(vesselType);

        return vesselTypeDto;
    }


    public async Task<bool> UpdAsync(string vesselTypeName, VesselTypeDTO vesselTypeDto, List<string> errorMessages)
    {
        ValidateVesselTypeUpd(vesselTypeName, vesselTypeDto, errorMessages);
        
        if (errorMessages.Any())
            return false;
        
        // Update the domain object with DTO values
        VesselType vesselType = _vesselTypeMapper.ToDomain(vesselTypeDto);
        VesselType? vesselTypeUpd = (await _vesselTypeRepository.UpdateVesselType(vesselType, errorMessages));
        if (vesselTypeUpd != null)
        {
            return false;
        }
        return true;
    }

    public async Task<(bool IsSuccess, VesselTypeDTO? VesselTypeDTO, List<string> ErrorMessages)> CreateAsync(VesselTypeDTO vesselTypeDto)
    {
        var errorMessages = new List<string>();

        ValidateVesselTypeCreate(vesselTypeDto, errorMessages);
  
        if (errorMessages.Any())
        {
            return (false, null, errorMessages);
        }
        try
        {
            VesselType vesselType = _vesselTypeMapper.ToDomain(vesselTypeDto);
            VesselType? createdVesselType = await _vesselTypeRepository.AddVesselType(vesselType);
            VesselTypeDTO? createdVesselTypeDto = createdVesselType != null ? _vesselTypeMapper.ToDto(createdVesselType) : null;
            return (true, createdVesselTypeDto, errorMessages);

        }
        catch (Exception e)
        {
            errorMessages.Add($"An error occurred while creating the vessel type: {e.Message}");
            return (false, null, errorMessages);
        } 
    }

    public async void ValidateVesselTypeUpd(string vesselTypeName, VesselTypeDTO vesselTypeDto, List<string> errorMessages)
    {
        VesselType? existing =  await _vesselTypeRepository.QueriesVesselTypeByName(vesselTypeName);
        if (existing == null)
        {
            errorMessages.Add("Not found");
            return;
        }

        VesselType? nameOwner = await _vesselTypeRepository.QueriesVesselTypeByName(vesselTypeDto.VesselTypeName);
        if (nameOwner != null && nameOwner.Id != existing.Id)
        {
            errorMessages.Add($"A vessel type with the name '{vesselTypeDto.VesselTypeName}' already exists.");
        }

        if (vesselTypeDto.VesselTypeName != vesselTypeName)
        {
            VesselType? idOwner =  await _vesselTypeRepository.QueriesVesselTypeByName(vesselTypeDto.VesselTypeName);
            if (idOwner != null && idOwner.Id != existing.Id)
            {
                errorMessages.Add($"A vessel type with the Name '{vesselTypeDto.VesselTypeName}' already exists.");
            }
        }
    }

    public async void ValidateVesselTypeCreate(VesselTypeDTO? vesselTypeDto, List<string> errorMessages)
    {
        if (await _vesselTypeRepository.QueriesVesselTypeByName(vesselTypeDto!.VesselTypeName) != null)
        {
            errorMessages.Add($"A vessel type with the name '{vesselTypeDto.VesselTypeName}' already exists.");
        }

    }
}