using DataModel.DTO;
using DataModel.Mapper;
using Domain.Model.StorageArea.ValueObjects;
using Domain.Model.Shared;
using Domain.Repository;
using Domain.Model.Container.Entities;
using Domain.Model.Dock.ValueObjects;

namespace Application.Services;

/// <summary>
/// Service class for managing storage areas
/// </summary>
public class StorageAreaService
{
    private readonly IStorageAreaRepository _storageAreaRepository;
    private readonly IDockRepository _dockRepository;
    private readonly StorageAreaMapper _storageAreaMapper;

    public StorageAreaService(IStorageAreaRepository storageAreaRepository, StorageAreaMapper storageAreaMapper, IDockRepository dockRepository)
    {
        _storageAreaRepository = storageAreaRepository;
        _storageAreaMapper = storageAreaMapper;
        _dockRepository = dockRepository;
    }

    public async Task<IEnumerable<StorageAreaDto>> GetAll()
    {
        var storageAreas = await _storageAreaRepository.GetStorageAreasAsync();
        return _storageAreaMapper.ToDto(storageAreas);
    }

    public async Task<StorageAreaDto?> GetByStorageId(string id)
    {
        try
        {
            var idVo = StorageId.Create(id);
            var sa = await _storageAreaRepository.GetStorageAreaByStorageIdAsync(idVo);
            if (sa == null) return null;
            return _storageAreaMapper.ToDto(sa);
        }
        catch (ArgumentException ex)
        {
            Console.WriteLine($"Invalid StorageId provided: {ex.Message}");
            return null;
        }
    }

    public async Task<IEnumerable<StorageAreaDto?>> GetByLocation(string location)
    {
        var locVo = Location.Create(location);
        var sa = await _storageAreaRepository.GetStorageAreaByLocationAsync(locVo);
        
        return _storageAreaMapper.ToDto(sa.Where(s => s != null).Cast<Domain.Model.StorageArea.Entities.StorageArea>());
    }

    public async Task<(bool IsSuccess, StorageAreaDto? StorageArea, List<string> ErrorMessages)> Create(StorageAreaDto dto)
    {
        var errorMessages = new List<string>();

        try
        {
            if (string.IsNullOrWhiteSpace(dto.StorageId))
            {
                errorMessages.Add("StorageId cannot be empty.");
                Console.WriteLine("[StorageAreaService.Create] Validation failed: " + string.Join("; ", errorMessages));
                return (false, null, errorMessages);
            }

            // validate format
            var _ = StorageId.Create(dto.StorageId);
        }
        catch (ArgumentException ex)
        {
            errorMessages.Add(ex.Message);
            Console.WriteLine("[StorageAreaService.Create] Validation exception: " + ex.Message);
            return (false, null, errorMessages);
        }

        // Validate occupancy vs capacity early to provide clear errors
        if (dto.Ocuppancy >= dto.Capacity)
        {
            errorMessages.Add("Occupancy must be less than capacity.");
            Console.WriteLine("[StorageAreaService.Create] Validation failed: " + string.Join("; ", errorMessages));
            return (false, null, errorMessages);
        }

        if (await _storageAreaRepository.StorageAreaExistsStorageId(new StorageId(dto.StorageId)))
        {
            errorMessages.Add($"A storage area with the StorageId '{dto.StorageId}' already exists.");
            Console.WriteLine("[StorageAreaService.Create] Exists check failed: " + string.Join("; ", errorMessages));
            return (false, null, errorMessages);
        }

        try
        {
            // Create domain object from DTO. Pass empty container list because user may not associate containers during creation.
            var domain = _storageAreaMapper.ToDomain(dto, new List<Container>());
            var created = await _storageAreaRepository.Register(domain);
            var createdDto = _storageAreaMapper.ToDto(created);
            return (true, createdDto, errorMessages);
        }
        catch (Exception ex)
        {
            errorMessages.Add($"An error occurred while creating the storage area: {ex.Message}");
            Console.WriteLine("[StorageAreaService.Create] Exception during register: " + ex);
            return (false, null, errorMessages);
        }
    }

    public async Task<bool> Update(string storageId, StorageAreaDto dto, List<string> errorMessages)
    {
        try
        {
            var _ = StorageId.Create(storageId);
        }
        catch (ArgumentException ex)
        {
            errorMessages.Add(ex.Message);
            return false;
        }

        var existing = await _storageAreaRepository.GetStorageAreaByStorageIdAsync(new StorageId(storageId));
        if (existing == null)
        {
            errorMessages.Add("Storage area not found.");
            return false;
        }

        // Validate occupancy vs capacity on incoming DTO before mapping
        if (dto.Ocuppancy >= dto.Capacity)
        {
            errorMessages.Add("Occupancy must be less than capacity.");
            return false;
        }

        // Map updated fields into domain. Pass empty container list; mapper will only update containers if any are provided.
        var updatedDomain = _storageAreaMapper.UpdateToDomain(existing, dto, new List<Container>());

        var result = await _storageAreaRepository.Update(new StorageId(storageId), updatedDomain, errorMessages);
        return result != null;
    }

    /// <summary>
    /// Set or update the distance (meters) from a storage area to a named dock.
    /// </summary>
    public async Task<(bool IsSuccess, List<string> Errors)> SetDockDistance(string storageId, string dockName, decimal meters)
    {
        var errors = new List<string>();

        try
        {
            var _ = StorageId.Create(storageId);
        }
        catch (ArgumentException ex)
        {
            errors.Add(ex.Message);
            return (false, errors);
        }

        if (string.IsNullOrWhiteSpace(dockName))
        {
            errors.Add("Dock name cannot be empty.");
            return (false, errors);
        }
        
        DockName dockNameVo = DockName.Create(dockName);
        if (!await _dockRepository.DockExistsName(dockNameVo))
        {
            errors.Add("Dock not found.");
            return (false, errors);
        }

        if (meters < 0m)
        {
            errors.Add("Distance must be greater or equal to 0.");
            return (false, errors);
        }

        var existing = await _storageAreaRepository.GetStorageAreaByStorageIdAsync(new StorageId(storageId));
        if (existing == null)
        {
            errors.Add("Storage area not found.");
            return (false, errors);
        }

        try
        {
            existing.AddOrUpdateDistance(dockName, meters);
        }
        catch (Exception ex)
        {
            errors.Add(ex.Message);
            return (false, errors);
        }

        var updated = await _storageAreaRepository.Update(new StorageId(storageId), existing, errors);
        if (updated == null)
        {
            return (false, errors);
        }

        return (true, errors);
    }

    /// <summary>
    /// Add a single container (by container business id) to a storage area.
    /// </summary>
    public async Task<(bool IsSuccess, List<string> Errors)> AddContainer(string storageId, string containerId)
    {
        var errors = new List<string>();

        try
        {
            var _ = StorageId.Create(storageId);
        }
        catch (ArgumentException ex)
        {
            errors.Add(ex.Message);
            return (false, errors);
        }

        if (string.IsNullOrWhiteSpace(containerId))
        {
            errors.Add("Container id cannot be empty.");
            return (false, errors);
        }

        var updated = await _storageAreaRepository.AddContainer(new StorageId(storageId), containerId, errors);
        if (updated == null)
        {
            if (!errors.Any()) errors.Add("Failed to add container.");
            return (false, errors);
        }

        return (true, errors);
    }

    /// <summary>
    /// Remove a single container (by container business id) from a storage area.
    /// </summary>
    public async Task<(bool IsSuccess, List<string> Errors)> RemoveContainer(string storageId, string containerId)
    {
        var errors = new List<string>();

        try
        {
            var _ = StorageId.Create(storageId);
        }
        catch (ArgumentException ex)
        {
            errors.Add(ex.Message);
            return (false, errors);
        }

        if (string.IsNullOrWhiteSpace(containerId))
        {
            errors.Add("Container id cannot be empty.");
            return (false, errors);
        }

        var updated = await _storageAreaRepository.RemoveContainer(new StorageId(storageId), containerId, errors);
        if (updated == null)
        {
            if (!errors.Any()) errors.Add("Failed to remove container.");
            return (false, errors);
        }

        return (true, errors);
    }

    /// <summary>
    /// Remove a distance (dockName) from a storage area.
    /// </summary>
    public async Task<(bool IsSuccess, List<string> Errors)> RemoveDockDistance(string storageId, string dockName)
    {
        var errors = new List<string>();

        try
        {
            var _ = StorageId.Create(storageId);
        }
        catch (ArgumentException ex)
        {
            errors.Add(ex.Message);
            return (false, errors);
        }

        if (string.IsNullOrWhiteSpace(dockName))
        {
            errors.Add("Dock name cannot be empty.");
            return (false, errors);
        }
        
        DockName dockNameVo = DockName.Create(dockName);
        if (!await _dockRepository.DockExistsName(dockNameVo))
        {
            errors.Add("Dock not found.");
            return (false, errors);
        }

        // Fetch existing entity (same pattern as SetDockDistance)
        var existing = await _storageAreaRepository.GetStorageAreaByStorageIdAsync(new StorageId(storageId));
        if (existing == null)
        {
            errors.Add("Storage area not found.");
            return (false, errors);
        }

        try
        {
            // Create a mutable copy of the current distances and attempt to remove the requested key.
            var current = existing.GetDistances(); // IReadOnlyDictionary<string, decimal>
            var dict = new Dictionary<string, decimal>(current, StringComparer.Ordinal);

            // Try direct key, trimmed key, then case-insensitive match as fallback.
            var removed = dict.Remove(dockName);
            if (!removed)
                removed = dict.Remove(dockName.Trim());

            if (!removed)
            {
                var match = dict.Keys.FirstOrDefault(k => string.Equals(k, dockName, StringComparison.OrdinalIgnoreCase)
                                                           || string.Equals(k, dockName.Trim(), StringComparison.OrdinalIgnoreCase));
                if (match != null)
                    removed = dict.Remove(match);
            }

            if (!removed)
            {
                // Nothing to remove — report to caller so they can decide how to handle it (NotFound vs BadRequest)
                errors.Add("Dock distance not found.");
                return (false, errors);
            }

            // Apply updated distances to domain object
            existing.SetDistances(dict);
        }
        catch (Exception ex)
        {
            errors.Add(ex.Message);
            return (false, errors);
        }

        var updated = await _storageAreaRepository.Update(new StorageId(storageId), existing, errors);
        if (updated == null)
        {
            return (false, errors);
        }

        return (true, errors);
    }
}
