using DataModel.DTO;
using DataModel.Mapper;
using Domain.Model.StorageArea.Entities;
using Domain.Model.StorageArea.ValueObjects;
using Domain.Model.Shared;
using Domain.Repository;

namespace Application.Services;

/// <summary>
/// Service class for managing storage areas
/// </summary>
public class StorageAreaService
{
    private readonly IStorageAreaRepository _storageAreaRepository;
    private readonly StorageAreaMapper _storageAreaMapper;

    public StorageAreaService(IStorageAreaRepository storageAreaRepository, StorageAreaMapper storageAreaMapper)
    {
        _storageAreaRepository = storageAreaRepository;
        _storageAreaMapper = storageAreaMapper;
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

    public async Task<StorageAreaDto?> GetByLocation(string location)
    {
        var locVo = Location.Create(location);
        var sa = await _storageAreaRepository.GetStorageAreaByLocationAsync(locVo);
        if (sa == null) return null;
        return _storageAreaMapper.ToDto(sa);
    }

    public async Task<(bool IsSuccess, StorageAreaDto? StorageArea, List<string> ErrorMessages)> Create(StorageAreaDto dto)
    {
        var errorMessages = new List<string>();

        try
        {
            if (string.IsNullOrWhiteSpace(dto.StorageId))
            {
                errorMessages.Add("StorageId cannot be empty.");
                return (false, null, errorMessages);
            }

            // validate format
            var _ = StorageId.Create(dto.StorageId);
        }
        catch (ArgumentException ex)
        {
            errorMessages.Add(ex.Message);
            return (false, null, errorMessages);
        }

        // Validate occupancy vs capacity early to provide clear errors
        if (dto.Ocuppancy > dto.Capacity)
        {
            errorMessages.Add("Occupancy cannot exceed capacity.");
            return (false, null, errorMessages);
        }

        if (await _storageAreaRepository.StorageAreaExistsStorageId(new StorageId(dto.StorageId)))
        {
            errorMessages.Add($"A storage area with the StorageId '{dto.StorageId}' already exists.");
            return (false, null, errorMessages);
        }

        try
        {
            // For now we create with empty container list; if container resolution is needed, the mapper/Service should be extended.
            var domain = _storageAreaMapper.ToDomain(dto, new List<Domain.Model.Container.Entities.Container>());
            var created = await _storageAreaRepository.Register(domain);
            var createdDto = _storageAreaMapper.ToDto(created);
            return (true, createdDto, errorMessages);
        }
        catch (Exception ex)
        {
            errorMessages.Add($"An error occurred while creating the storage area: {ex.Message}");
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
        if (dto.Ocuppancy > dto.Capacity)
        {
            errorMessages.Add("Occupancy cannot exceed capacity.");
            return false;
        }

        // Map updated fields into domain
        var containers = new List<Domain.Model.Container.Entities.Container>();
        var updatedDomain = _storageAreaMapper.UpdateToDomain(existing, dto, containers);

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
}
