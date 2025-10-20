using System.Runtime.InteropServices.JavaScript;
using DataModel.Mapper;
using Domain.Model.VesselType.Entities;
using Domain.Repository;

namespace Application.Services;

using DataModel.DTO;



public class VesselTypeService {

    private readonly IVesselTypeRepository _vesselTypeRepository;
    
    private readonly VesselTypeMapper _vesselTypeMapper;

    public VesselTypeService(IVesselTypeRepository vesselTypeRepository, VesselTypeMapper vesselTypeMapper) {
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
    
    
    public async Task<bool> CreateUpdAsync(VesselTypeDTO vesselTypeDto)
    {
        if (ValidateVesselType(vesselTypeDto))
        {
            VesselType? vesselType = _vesselTypeMapper.ToDomain(vesselTypeDto);
            if (vesselType != null)
            {
                VesselType? existingVesselType = await _vesselTypeRepository.CheckVesselTypeExist(vesselType);
                return await _vesselTypeRepository.CreateUpdVesselType(vesselType, existingVesselType)?? false;
            }
        }
        return false;
    }

    public Boolean ValidateVesselType(VesselTypeDTO vesselTypeDto) {
        if (vesselTypeDto == null) {
            return false;
        }
        else
        {
            return true;
        }
    }
    


}