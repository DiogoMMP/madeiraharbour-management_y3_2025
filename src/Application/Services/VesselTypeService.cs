using DataModel.Mapper;
using Domain.Model.VesselType.Entities;
using Domain.Repository;

namespace Application.Services;

using DataModel.DTO;

/// <summary>
/// Service class for managing vessel types.
/// </summary>
public class VesselTypeService
{
    /// <summary>
    /// Repository for accessing vessel type data.
    /// </summary>
    private readonly IVesselTypeRepository _vesselTypeRepository;

    /// <summary>
    /// Mapper for converting between VesselType domain and DTOs.
    /// </summary>
    private readonly VesselTypeMapper _vesselTypeMapper;

    /// <summary>
    /// Initializes a new instance of the <see cref="VesselTypeService"/> class.
    /// </summary>
    /// <param name="vesselTypeRepository">Repository for vessel type operations.</param>
    /// <param name="vesselTypeMapper">Mapper for converting between domain and DTOs.</param>
    public VesselTypeService(IVesselTypeRepository vesselTypeRepository, VesselTypeMapper vesselTypeMapper)
    {
        _vesselTypeRepository = vesselTypeRepository;
        _vesselTypeMapper = vesselTypeMapper;
    }

    /// <summary>
    /// Retrieve all vessel types.
    /// </summary>
    /// <returns>A collection of <see cref="VesselTypeDTO"/> representing all vessel types.</returns>
    public async Task<IEnumerable<VesselTypeDTO?>> GetAll()
    {
        List<VesselType?> vesselTypes = await _vesselTypeRepository.GetVesselTypesAsync();
        IEnumerable<VesselTypeDTO?> vesselTypesDto = _vesselTypeMapper.ToDtoList(vesselTypes);
        return vesselTypesDto;
    }

    /// <summary>
    /// Retrieve a vessel type by its name.
    /// </summary>
    /// <param name="vesselName">The name of the vessel type to retrieve.</param>
    /// <returns>A <see cref="VesselTypeDTO"/> if found; otherwise, null.</returns>
    public async Task<VesselTypeDTO?> GetVesselTypeByNameAsync(string vesselName)
    {
        VesselType? vesselType = await _vesselTypeRepository.QueriesVesselTypeByName(vesselName);
        if (vesselType == null)
            return null;

        VesselTypeDTO vesselTypeDto = _vesselTypeMapper.ToDto(vesselType);
        return vesselTypeDto;
    }

    /// <summary>
    /// Retrieve a vessel type by its description.
    /// </summary>
    /// <param name="vesselTypeDesc">The description of the vessel type.</param>
    /// <returns>A <see cref="VesselTypeDTO"/> if found; otherwise, null.</returns>
    public async Task<VesselTypeDTO?> GetVesselTypeByDescAsync(string vesselTypeDesc)
    {
        VesselType? vesselType = await _vesselTypeRepository.QueriesVesselTypeByDesc(vesselTypeDesc);
        if (vesselType == null)
            return null;

        VesselTypeDTO vesselTypeDto = _vesselTypeMapper.ToDto(vesselType);
        return vesselTypeDto;
    }

    /// <summary>
    /// Update an existing vessel type.
    /// </summary>
    /// <param name="vesselTypeName">The name of the vessel type to update.</param>
    /// <param name="vesselTypeDto">The <see cref="VesselTypeDTO"/> containing updated details.</param>
    /// <param name="errorMessages">A list to collect error messages during the update process.</param>
    /// <returns>A boolean indicating success or failure of the update operation.</returns>
    public async Task<bool> UpdAsync(string vesselTypeName, VesselTypeDTO vesselTypeDto, List<string> errorMessages)
    {
        await ValidateVesselTypeUpd(vesselTypeName, vesselTypeDto, errorMessages);

        if (errorMessages.Any())
            return false;
        VesselType? existingVesselType = await _vesselTypeRepository.QueriesVesselTypeByName(vesselTypeName);
        if (existingVesselType == null)
        {
            return false;
        }
        VesselType vesselType = _vesselTypeMapper.UpdateToDomain(existingVesselType ,vesselTypeDto);
        VesselType? vesselTypeUpd = await _vesselTypeRepository.UpdateVesselType(vesselType, vesselTypeName, errorMessages);
        return vesselTypeUpd != null;
    }

    /// <summary>
    /// Create a new vessel type.
    /// </summary>
    /// <param name="vesselTypeDto">The <see cref="VesselTypeDTO"/> containing the details of the vessel type to create.</param>
    /// <returns>
    /// A tuple containing:
    /// - A boolean indicating success or failure.
    /// - The created <see cref="VesselTypeDTO"/> if successful; otherwise, null.
    /// - A list of error messages if any issues occurred during creation.
    /// </returns>
    public async Task<(bool IsSuccess, VesselTypeDTO? VesselTypeDTO, List<string> ErrorMessages)> CreateAsync(VesselTypeDTO vesselTypeDto)
    {
        var errorMessages = new List<string>();
        await ValidateVesselTypeCreate(vesselTypeDto, errorMessages);

        if (errorMessages.Any())
            return (false, null, errorMessages);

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

    /// <summary>
    /// Validate an update operation for a vessel type.
    /// </summary>
    /// <param name="vesselTypeName">The name of the vessel type to update.</param>
    /// <param name="vesselTypeDto">The <see cref="VesselTypeDTO"/> containing updated details.</param>
    /// <param name="errorMessages">A list to collect error messages during validation.</param>
    public async Task ValidateVesselTypeUpd(string vesselTypeName, VesselTypeDTO vesselTypeDto, List<string> errorMessages)
    {
        VesselType? existing = await _vesselTypeRepository.QueriesVesselTypeByName(vesselTypeName);
        if (existing == null)
        {
            errorMessages.Add("Not found");
            return;
        }

        VesselType? nameOwner = await _vesselTypeRepository.QueriesVesselTypeByName(vesselTypeDto.VesselTypeName);
        if (nameOwner != null && nameOwner.Id != existing.Id)
            errorMessages.Add($"A vessel type with the name '{vesselTypeDto.VesselTypeName}' already exists.");

        if (vesselTypeDto.VesselTypeName != vesselTypeName)
        {
            errorMessages.Add($"Not possible to change the name.");
        }

        VesselType? idOwner = await _vesselTypeRepository.QueriesVesselTypeByName(vesselTypeDto.VesselTypeName);
            if (idOwner != null && idOwner.Id != existing.Id)
                errorMessages.Add($"A vessel type with the Name '{vesselTypeDto.VesselTypeName}' already exists.");
        
    }

    /// <summary>
    /// Validate a create operation for a vessel type.
    /// </summary>
    /// <param name="vesselTypeDto">The <see cref="VesselTypeDTO"/> containing details to validate.</param>
    /// <param name="errorMessages">A list to collect error messages during validation.</param>
    public async Task ValidateVesselTypeCreate(VesselTypeDTO? vesselTypeDto, List<string> errorMessages)
    {
        if (vesselTypeDto != null && await _vesselTypeRepository.QueriesVesselTypeByName(vesselTypeDto.VesselTypeName) != null)
            errorMessages.Add($"A vessel type with the name '{vesselTypeDto.VesselTypeName}' already exists.");
        
    }
}
