using System.Runtime.InteropServices.JavaScript;
using DataModel.Mapper;
using Domain.Model.Vessel.Entities;
using Domain.Repository;

namespace Application.Services;

using DataModel.DTO;


/// <summary>
/// Service class for managing qualifications
/// </summary>
public class VesselService {

    /// <summary>
    /// Repository for accessing qualification data
    /// </summary>
    private readonly IVesselRepository _vesselRepository;

    /// <summary>
    /// Constructor to initialize the service with a qualification repository
    /// </summary>
    /// <param name="qualificationRepository">
    /// Repository for accessing qualification data
    /// </param>
    public VesselService(IVesselRepository vesselRepository) {
        _vesselRepository = vesselRepository;
    }

 
    public async Task<VesselDto?> getVesselByIMO(string imo)
    {
        Vessel? vessel = await _vesselRepository.queriesVesselByIMO(imo);

        if (vessel == null)
            return null;

        VesselDto vesselDTO = VesselMapper.ToDTO(vessel);

        return vesselDTO;
    }
    
    public async Task<bool> createUpdAsync(VesselDto vesselDto)
    {
        if (validateVessel(vesselDto))
        {
            Vessel vessel = VesselDto.ToDomain(vesselDto);
            return await _vesselRepository.createUpdVessel(vessel)?? false;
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