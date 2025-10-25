using DataModel.Mapper;
using Domain.Model.Dock.Entities;
using Domain.Model.Dock.ValueObjects;
using Domain.Model.Vessel.Entities;
using Domain.Model.VesselType.Entities;
using Domain.Repository;

namespace Application.Services;

using DataModel.DTO;

public class VesselService {

    private readonly IVesselRepository _vesselRepository;
    private readonly VesselMapper _vesselMapper;
    private readonly IDockRepository _dockRepository;
    private readonly IVesselTypeRepository _vesselTypeRepository;

    /// <summary>
    /// Initializes a new instance of the VesselService with repository and mapper dependencies.
    /// </summary>
    /// <param name="vesselRepository">Repository used to access vessel data.</param>
    /// <param name="vesselMapper">Mapper used to convert between domain and DTO vessels.</param>
    /// <param name="dockRepository"></param>
    /// <param name="vesselTypeRepository"></param>
    public VesselService(IVesselRepository vesselRepository, VesselMapper vesselMapper, IDockRepository dockRepository, IVesselTypeRepository vesselTypeRepository) {
        _vesselRepository = vesselRepository;
        _vesselMapper = vesselMapper;
        _dockRepository = dockRepository;
        _vesselTypeRepository = vesselTypeRepository;
    }

    /// <summary>
    /// Retrieves all vessels including vessel type information.
    /// </summary>
    /// <returns>A collection of VesselDto with vessel type details.</returns>
    public async Task<IEnumerable<VesselDto?>?> GetAllVtAsync()
    {
        IEnumerable<Vessel?>? vessels = await _vesselRepository.GetAllVtList();
        if (vessels == null) return null;
        return _vesselMapper.ToDtoList(vessels);
    }

    /// <summary>
    /// Retrieves a vessel by its IMO identifier.
    /// </summary>
    /// <param name="imo">The unique IMO of the vessel.</param>
    /// <returns>A VesselDto if found; otherwise null.</returns>
    public async Task<VesselDto?> GetVesselByImoAsync(string imo)
    {
        Vessel? vessel = await _vesselRepository.QueriesVesselByImo(imo);
        if (vessel == null) return null;
        return _vesselMapper.ToDto(vessel);
    }

    /// <summary>
    /// Returns all vessels of a specific type as DTOs.
    /// </summary>
    /// <param name="vesselTypeName">The name of the vessel type.</param>
    /// <returns>List of VesselDto objects matching the type.</returns>
    public async Task<IEnumerable<VesselDto>> GetVesselByTypeAsync(string vesselTypeName)
    {
        // Call the repository to get vessels by type
        var vessels = await _vesselRepository.QueriesVesselsByType(vesselTypeName);

        // Map the domain objects to DTOs and return
        return _vesselMapper.ToDtoList(vessels);
    }
    
    /// <summary>
    /// Retrieves a vessel by its name.
    /// </summary>
    /// <param name="imo">The name of the vessel.</param>
    /// <returns>A VesselDto if found; otherwise null.</returns>
    public async Task<VesselDto?> GetVesselByNameAsync(string imo)
    {
        Vessel? vessel = await _vesselRepository.QueriesVesselByImo(imo);
        if (vessel == null) return null;
        return _vesselMapper.ToDto(vessel);
    }

    /// <summary>
    /// Retrieves a vessel by its operator or other logical key.
    /// </summary>
    /// <param name="imo">The operator key of the vessel.</param>
    /// <returns>A VesselDto if found; otherwise null.</returns>
    public async Task<VesselDto?> GetVesselByOpAsync(string imo)
    {
        Vessel? vessel = await _vesselRepository.QueriesVesselByImo(imo);
        if (vessel == null) return null;
        return _vesselMapper.ToDto(vessel);
    }

    /// <summary>
    /// Updates an existing vessel with new DTO values.
    /// </summary>
    /// <param name="vesselImo">The current IMO of the vessel to update.</param>
    /// <param name="vesselDto">DTO containing updated vessel information.</param>
    /// <param name="errorMessages">List of errors encountered during validation or update.</param>
    /// <returns>True if update succeeded; otherwise false.</returns>
    public async Task<bool> UpdAsync(string vesselImo, VesselDto vesselDto, List<string> errorMessages)
    {
        await ValidateVesselUpd(vesselImo, vesselDto, errorMessages);
        if (errorMessages.Any()) return false;

        Vessel? existing = await _vesselRepository.QueriesVesselByImo(vesselImo);
        if (existing != null)
        {
            Vessel vessel = _vesselMapper.UpdateToDomain(existing ,vesselDto);
            Vessel? vesselUpd = (await _vesselRepository.UpdateVessel(vessel, existing, errorMessages));
            return vesselUpd != null;
        }
        return false;
    }

    /// <summary>
    /// Creates a new vessel after validation.
    /// </summary>
    /// <param name="vesselDto">DTO containing vessel data to persist.</param>
    /// <returns>Tuple with success flag, created VesselDto, and error messages if any.</returns>
    public async Task<(bool IsSuccess, VesselDto? VesselDTO, List<string> ErrorMessages)> CreateAsync(VesselDto vesselDto)
    {
        var errorMessages = new List<string>();
        try
        {
            VesselType? vesselType = await _vesselTypeRepository.QueriesVesselTypeByName(vesselDto.VesselTypeName);
            Dock? dock = await _dockRepository.GetDockByDockIdAsync(new DockId(vesselDto.DockId));
            
            await ValidateVesselCreate(vesselDto, vesselType, dock, errorMessages);
            if (errorMessages.Any()) return (false, null, errorMessages);
            
            Vessel vessel = _vesselMapper.dtoToDomain(vesselDto, vesselType, dock);
            Vessel? createdVessel = await _vesselRepository.AddVessel(vessel);
            VesselDto? createdVesselDto = createdVessel != null ? _vesselMapper.ToDto(createdVessel) : null;
            return (true, createdVesselDto, errorMessages);

        }
        catch (Exception e)
        {
            errorMessages.Add($"An error occurred while creating the vessel: {e.Message}");
            return (false, null, errorMessages);
        }
    }

    /// <summary>
    /// Validates a vessel update to ensure existence and uniqueness.
    /// </summary>
    /// <param name="vesselImo">The current IMO of the vessel to validate.</param>
    /// <param name="vesselDto">DTO containing the updated values.</param>
    /// <param name="errorMessages">List to collect validation errors.</param>
    public async Task ValidateVesselUpd(string vesselImo, VesselDto vesselDto, List<string> errorMessages)
    {
        Vessel? existing = await _vesselRepository.QueriesVesselByImo(vesselImo);
        if (existing == null) { errorMessages.Add("There is not a vessel with the IMO, "+ vesselImo +", to update"); return; }

        Vessel? nameOwner = await _vesselRepository.QueriesVesselByImo(vesselDto.IMO);
        if (nameOwner != null && nameOwner.Id != existing.Id) errorMessages.Add($"You cannot change the IMO to '{vesselDto.IMO}'.");
    }

    /// <summary>
    /// Validates a vessel creation to ensure uniqueness.
    /// </summary>
    /// <param name="vesselDto">DTO containing vessel data.</param>
    /// <param name="dock"></param>
    /// <param name="errorMessages">List to collect validation errors.</param>
    /// <param name="vesselType"></param>
    public async Task ValidateVesselCreate(VesselDto? vesselDto, VesselType? vesselType, Dock? dock , List<string> errorMessages)
    {
        if (vesselDto == null)
        { errorMessages.Add("There is not a vessel with the IMO."); return;
        }
        if (await _vesselRepository.QueriesVesselByName(vesselDto.IMO) != null) errorMessages.Add($"A vessel with the IMO '{vesselDto.IMO}' already exists.");
        
        if (dock == null) errorMessages.Add($"There is not a dock with the id '{vesselDto.DockId}' to assign to the vessel.");
        if (vesselType == null) errorMessages.Add($"There is not a vessel type with the name '{vesselDto.VesselTypeName}' to assign to the vessel.");


        if (dock != null)
        {
            List<VesselType> docks = dock.VesselTypes.ToList();
            int check = 0;
            foreach (var dockVesselType in docks)
            {
                if (vesselType != null && dockVesselType.VesselTypeName.Value.Equals(vesselType.VesselTypeName.Value))
                {   
                    check++;
                }
            }

            if (check == 0)
            {
                errorMessages.Add($"The dock with id '{vesselDto.DockId}' does not support vessels of type '{vesselDto.VesselTypeName}'.");
            }
        }
    }
}