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

 
    public async Task<VesselTypeDTO?> GetVesselTypeByNameAsync(string vesselName)
    {
        VesselType? vesselType = await _vesselTypeRepository.QueriesVesselTypeByName(vesselName);

        if (vesselType == null)
            return null;

        VesselTypeDTO vesselTypeDTO = _vesselTypeMapper.ToDto(vesselType);

        return vesselTypeDTO;
    }
    
    public async Task<bool> CreateUpdAsync(VesselTypeDTO vesselTypeDto)
    {
        if (ValidateVesselType(vesselTypeDto))
        {
            VesselType vesselType = _vesselTypeMapper.ToDomain(vesselTypeDto);
            VesselType? existingVesselType = await _vesselTypeRepository.CheckVesselTypeExist(vesselType);
            return await _vesselTypeRepository.CreateUpdVesselType(vesselType, existingVesselType)?? false;
        }
        return false;
    }

    public Boolean ValidateVesselType(VesselTypeDTO vesselTypeDTO) {
        if (vesselTypeDTO == null) {
            return false;
        }
        else
        {
            return true;
        }
    }
    


}