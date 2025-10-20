using System.Runtime.InteropServices.JavaScript;
using DataModel.Mapper;
using Domain.Model.VesselType.Entities;
using Domain.Repository;

namespace Application.Services;

using DataModel.DTO;



public class VesselTypeService {

    private readonly IVesselTypeRepository _vesselTypeRepository;
    
    private readonly VesselTypeMapper _vesselTypeMapper;

    public VesselTypeService(IVesselTypeRepository vesselTypeRepository) {
        _vesselTypeRepository = vesselTypeRepository;
    }

 
    public async Task<VesselTypeDTO?> getVesselTypeByNameAsync(string vesselName)
    {
        VesselType? vesselType = await _vesselTypeRepository.queriesVesselTypeByName(vesselName);

        if (vesselType == null)
            return null;

        VesselTypeDTO vesselTypeDTO = _vesselTypeMapper.ToDTO(vesselType);

        return vesselTypeDTO;
    }
    
    public async Task<bool> createUpdAsync(VesselTypeDTO vesselTypeDto)
    {
        if (validateVesselType(vesselTypeDto))
        {
            VesselType vesselType = _vesselTypeMapper.ToDomain(vesselTypeDto);
            VesselType? existingVesselType = await _vesselTypeRepository.checkVesselTypeExist(vesselType);
            return await _vesselTypeRepository.createUpdVesselType(vesselType, existingVesselType)?? false;
        }
        return false;
    }

    public Boolean validateVesselType(VesselTypeDTO vesselTypeDTO) {
        if (vesselTypeDTO == null) {
            return false;
        }
        else
        {
            return true;
        }
    }
    


}