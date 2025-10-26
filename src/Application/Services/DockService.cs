using DataModel.DTO;
using DataModel.Mapper;
using Domain.Model.Dock.Entities;
using Domain.Model.Dock.ValueObjects;
using Domain.Model.Shared;
using Domain.Repository;

namespace Application.Services;

/// <summary>
/// Service class for managing docks
/// </summary>
public class DockService
{
    /// <summary>
    /// Repository for accessing dock data
    /// </summary>
    private readonly IDockRepository _dockRepository;

    /// <summary>
    /// Repository for accessing vessel type data
    /// </summary>
    private readonly IVesselTypeRepository _vesselTypeRepository;

    private readonly DockMapper _dockMapper;

    /// <summary>
    /// Constructor to initialize the service with required repositories
    /// </summary>
    /// <param name="dockRepository">Repository for dock data</param>
    /// <param name="vesselTypeRepository">Repository for vessel type data</param>
    /// <param name="dockMapper">Mapper para conversão de Dock</param>
    public DockService(IDockRepository dockRepository, IVesselTypeRepository vesselTypeRepository,
        DockMapper dockMapper)
    {
        _dockRepository = dockRepository;
        _vesselTypeRepository = vesselTypeRepository;
        _dockMapper = dockMapper;
    }

    /// <summary>
    /// Retrieves all docks and converts them to DTOs
    /// </summary>
    /// <returns>A collection of DockDTOs</returns>
    public async Task<IEnumerable<DockDTO>> GetAll()
    {
        IEnumerable<Dock> docks = await _dockRepository.GetDocksAsync();

        IEnumerable<DockDTO> docksDto = _dockMapper.ToDTO(docks);

        return docksDto;
    }

    /// <summary>
    /// Retrieves a dock by its DockId and converts it to a DTO
    /// </summary>
    /// <param name="id">The DockId of the dock to retrieve</param>
    /// <returns>The DockDTO if found, otherwise null</returns>
    public async Task<DockDTO?> GetByDockId(string id)
    {
        try
        {
            var idVo = DockId.Create(id);
            Dock? dock = await _dockRepository.GetDockByDockIdAsync(idVo);

            if (dock == null)
                return null;

            DockDTO dockDto = _dockMapper.ToDTO(dock);

            return dockDto;
        }
        catch (ArgumentException ex)
        {
            // Invalid DockId format -> treat as not found / invalid input
            Console.WriteLine($"Invalid DockId provided: {ex.Message}");
            return null;
        }
    }

    /// <summary>
    /// Retrieves a dock by its name and converts it to a DTO
    /// </summary>
    /// <param name="name">The name of the dock to retrieve</param>
    /// <returns>The DockDTO if found, otherwise null</returns> 
    public async Task<DockDTO?> GetByName(string name)
    {
        var nameVo = DockName.Create(name);
        Dock? dock = await _dockRepository.GetDockByNameAsync(nameVo);

        if (dock == null)
            return null;

        DockDTO dockDto = _dockMapper.ToDTO(dock);

        return dockDto;
    }

    /// <summary>
    /// Retrieves docks that can accommodate a specific vessel type and converts them to DTOs
    /// </summary>
    /// <param name="vesselTypeName">The name of the vessel type</param>
    /// <returns>A collection of DockDTOs that can accommodate the specified vessel type</returns>
    public async Task<IEnumerable<DockDTO>> GetByVesselType(string vesselTypeName)
    {
        var vesselTypeNameVo = new Name(vesselTypeName);
        IEnumerable<Dock> docks = await _dockRepository.GetDocksByVesselTypeAsync(vesselTypeNameVo);

        IEnumerable<DockDTO> docksDto = _dockMapper.ToDTO(docks);

        return docksDto;
    }

    /// <summary>
    /// Retrieves docks located in a specific location and converts them to DTOs
    /// </summary>
    /// <param name="location">The location to filter docks by</param>
    /// <returns>A collection of DockDTOs located in the specified location</returns>
    public async Task<IEnumerable<DockDTO>> GetByLocation(string location)
    {
        var locationVo = Location.Create(location);
        IEnumerable<Dock> docks = await _dockRepository.GetDocksByLocationAsync(locationVo);

        IEnumerable<DockDTO> docksDto = _dockMapper.ToDTO(docks);

        return docksDto;
    }

    /// <summary>
    /// Creates a new dock from the provided DockDTO, ensuring no duplicates exist
    /// </summary>
    /// <param name="dockDto">The DockDTO containing the data for the new dock</param>
    /// <returns>A tuple indicating success, the created DockDTO if successful, and any error messages</returns>
    public async Task<(bool IsSuccess, DockDTO? Dock, List<string> ErrorMessages)> Create(DockDTO dockDto)
    {
        var errorMessages = new List<string>();

        if (dockDto == null)
        {
            errorMessages.Add("Dock data is required.");
            return (false, null, errorMessages);
        }

        // Validate DockId early and return friendly error if invalid
        try
        {
            if (string.IsNullOrWhiteSpace(dockDto.DockId))
            {
                errorMessages.Add("DockId cannot be empty.");
                return (false, null, errorMessages);
            }

            // This will throw ArgumentException if format is invalid
            var _ = DockId.Create(dockDto.DockId);
        }
        catch (ArgumentException ex)
        {
            errorMessages.Add(ex.Message);
            return (false, null, errorMessages);
        }

        if (await _dockRepository.DockExistsName(DockName.Create(dockDto.DockName)))
        {
            errorMessages.Add($"A dock with the name '{dockDto.DockName}' already exists.");
        }

        try
        {
            if (await _dockRepository.DockExistsDockId(DockId.Create(dockDto.DockId)))
            {
                errorMessages.Add($"A dock with the DockId '{dockDto.DockId}' already exists.");
            }
        }
        catch (ArgumentException ex)
        {
            // Shouldn't happen because we validated above, but be defensive
            errorMessages.Add(ex.Message);
        }

        // VesselType validation: must have at least one valid vessel type
        var allVesselTypes = await _vesselType_repository_GetSafe();
        var requestedVesselTypes = dockDto.VesselTypes ?? new List<string>();
        var selectedVesselTypes = (allVesselTypes ?? Enumerable.Empty<Domain.Model.VesselType.Entities.VesselType>())
            .Where(vt => vt != null && requestedVesselTypes.Contains(vt.GetVesselTypeName().Value))
            .Select(vt => vt) // cast to non-nullable after filtering
            .ToList();
        if (selectedVesselTypes.Count == 0)
        {
            errorMessages.Add($"At least one valid Vessel Type must be selected for the dock.");
            return (false, null, errorMessages);
        }

        if (errorMessages.Any())
        {
            return (false, null, errorMessages);
        }

        try
        {
            Dock dock = _dockMapper.ToDomain(dockDto, selectedVesselTypes);

            Dock createdDock = await _dockRepository.Register(dock);
            DockDTO createdDockDto = _dockMapper.ToDTO(createdDock);

            return (true, createdDockDto, errorMessages);
        }
        catch (Exception ex)
        {
            errorMessages.Add($"An error occurred while creating the dock: {ex.Message}");
            return (false, null, errorMessages);
        }
    }

    /// <summary>
    /// Updates an existing dock with new data from the provided DockDTO
    /// </summary>
    /// <param name="dockId">The DockId of the dock to update</param>
    /// <param name="dockDto">The DockDTO containing the updated data</param>
    /// <param name="errorMessages">A list to collect any error messages during the update</param>
    /// <returns>True if the update was successful, otherwise false</returns>
    public async Task<bool> Update(string dockId, DockDTO dockDto, List<string> errorMessages)
    {
        // Validate the provided dockId first
        try
        {
            var _ = DockId.Create(dockId);
        }
        catch (ArgumentException ex)
        {
            errorMessages.Add(ex.Message);
            return false;
        }

        Dock? existing = await _dockRepository.GetDockByDockIdAsync(DockId.Create(dockId));
        if (existing == null)
        {
            errorMessages.Add("Dock not found.");
            return false;
        }

        Dock? nameOwner = await _dockRepository.GetDockByNameAsync(DockName.Create(dockDto.DockName));
        if (nameOwner != null && nameOwner.GetDockId().Value != dockId)
        {
            errorMessages.Add($"A dock with the name '{dockDto.DockName}' already exists.");
            return false;
        }

        if (dockDto.DockId != dockId)
        {
            Dock? idOwner = await _dock_repository_GetByDockIdSafe(dockDto.DockId);
            if (idOwner != null && idOwner.GetDockId().Value != dockId)
            {
                errorMessages.Add($"A dock with the DockId '{dockDto.DockId}' already exists.");
                return false;
            }
        }

        var allVesselTypes = await _vesselTypeRepository.GetVesselTypesAsync();
        var safeAllVesselTypes = (allVesselTypes ?? Enumerable.Empty<Domain.Model.VesselType.Entities.VesselType>());
        var requestedVesselTypesForUpdate = dockDto?.VesselTypes ?? new List<string>();
        var selectedVesselTypes = safeAllVesselTypes
            .Where(vt => vt != null && requestedVesselTypesForUpdate.Contains(vt.GetVesselTypeName().Value))
            .Select(vt => vt)
            .ToList();

        if (selectedVesselTypes.Count == 0)
        {
            errorMessages.Add($"At least one valid Vessel Type must be selected for the dock.");
            return false;
        }

        Dock updatedDomain = _dockMapper.UpdateToDomain(existing, dockDto, selectedVesselTypes);

        await _dockRepository.Update(DockId.Create(dockId), updatedDomain, errorMessages);

        return true;
    }

    // Helper to safely get dock by dockId string without throwing on invalid format
    private async Task<Dock?> _dock_repository_GetByDockIdSafe(string? maybeId)
    {
        if (string.IsNullOrWhiteSpace(maybeId)) return null;
        try
        {
            return await _dockRepository.GetDockByDockIdAsync(DockId.Create(maybeId));
        }
        catch
        {
            return null;
        }
    }

    private async Task<IEnumerable<Domain.Model.VesselType.Entities.VesselType>?> _vesselType_repository_GetSafe()
    {
        try
        {
            var vt = await _vesselTypeRepository.GetVesselTypesAsync();
            return vt ?? Enumerable.Empty<Domain.Model.VesselType.Entities.VesselType>();
        }
        catch
        {
            return Enumerable.Empty<Domain.Model.VesselType.Entities.VesselType>();
        }
    }
}