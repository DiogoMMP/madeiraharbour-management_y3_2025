using DataModel.DTO;
using Domain.Repository;
using Domain.Model.PhysicalResource.Entities;
using Domain.Model.PhysicalResource.ValueObjects;
using Domain.Model.Qualification.Entities;
using Domain.Model.Shared;
using Domain.Model.Dock.ValueObjects;
using Domain.Model.Dock.Entities;
using Domain.Model.StorageArea.ValueObjects;
using Domain.Model.StorageArea.Entities;

namespace Application.Services;

public class PhysicalResourceService
{
    private readonly IPhysicalResourceRepository _repo;
    private readonly IQualificationRepository _qualificationRepo;
    private readonly DataModel.Mapper.PhysicalResourceMapper _mapper;
    private readonly IDockRepository _dockRepository;
    private readonly IStorageAreaRepository _storageAreaRepository;

    public PhysicalResourceService(IPhysicalResourceRepository repo, IQualificationRepository qualificationRepo,
        DataModel.Mapper.PhysicalResourceMapper mapper, IDockRepository dockRepository, IStorageAreaRepository storageAreaRepository)
    {
        _repo = repo;
        _qualificationRepo = qualificationRepo;
        _mapper = mapper;
        _dockRepository = dockRepository;
        _storageAreaRepository = storageAreaRepository;
    }

    private static OperationalCapacity BuildOperationalCapacityFor(PhysicalResourceType resourceType,
        PhysicalResourceCreateDto dto)
    {
        var oc = dto.OperationalCapacity;

        // Prefer explicit CapacityKind if provided in nested OperationalCapacity
        if (!string.IsNullOrWhiteSpace(oc?.CapacityKind))
        {
            if (Enum.TryParse<OperationalCapacity.CapacityKind>(oc.CapacityKind, true, out var k))
            {
                switch (k)
                {
                    case OperationalCapacity.CapacityKind.Crane:
                        if (oc?.ContainersPerHour.HasValue == true && oc.ContainersPerHour.Value > 0)
                            return OperationalCapacity.ForCrane(oc.ContainersPerHour.Value);
                        break;
                    case OperationalCapacity.CapacityKind.Truck:
                        if (oc?.ContainersPerTrip.HasValue == true && oc.AverageSpeedKmph.HasValue &&
                            oc.ContainersPerTrip.Value > 0 && oc.AverageSpeedKmph.Value > 0)
                            return OperationalCapacity.ForTruck(oc.ContainersPerTrip.Value, oc.AverageSpeedKmph.Value);
                        break;
                    default:
                        if (oc?.GenericValue.HasValue == true && oc.GenericValue.Value > 0)
                            return OperationalCapacity.ForGeneric(oc.GenericValue.Value);
                        break;
                }
            }
        }

        // Otherwise use resourceType-based required fields
        return resourceType switch
        {
            PhysicalResourceType.FixedCrane or PhysicalResourceType.MobileCrane =>
                (oc?.ContainersPerHour.HasValue == true && oc.ContainersPerHour.Value > 0)
                    ? OperationalCapacity.ForCrane(oc!.ContainersPerHour.Value)
                    : OperationalCapacity.ForCrane(1.0),
            PhysicalResourceType.Truck => (oc?.ContainersPerTrip.HasValue == true && oc.AverageSpeedKmph.HasValue &&
                                           oc.ContainersPerTrip.Value > 0 && oc.AverageSpeedKmph.Value > 0)
                ? OperationalCapacity.ForTruck(oc!.ContainersPerTrip.Value, oc.AverageSpeedKmph.Value)
                : OperationalCapacity.ForTruck(1, 10.0),
            _ => (oc?.GenericValue.HasValue == true && oc.GenericValue.Value > 0)
                ? OperationalCapacity.ForGeneric(oc!.GenericValue.Value)
                : OperationalCapacity.ForGeneric(1)
        };
    }

    private static OperationalCapacity BuildOperationalCapacityForUpdate(PhysicalResourceType resourceType,
        PhysicalResourceUpdateDto dto, OperationalCapacity existing)
    {
        var oc = dto.OperationalCapacity;

        // If capacity fields provided prefer them
        if (!string.IsNullOrWhiteSpace(oc?.CapacityKind))
        {
            if (Enum.TryParse<OperationalCapacity.CapacityKind>(oc.CapacityKind, true, out var k))
            {
                switch (k)
                {
                    case OperationalCapacity.CapacityKind.Crane:
                        if (oc?.ContainersPerHour.HasValue == true && oc.ContainersPerHour.Value > 0)
                            return OperationalCapacity.ForCrane(oc.ContainersPerHour.Value);
                        break;
                    case OperationalCapacity.CapacityKind.Truck:
                        if (oc?.ContainersPerTrip.HasValue == true && oc.AverageSpeedKmph.HasValue &&
                            oc.ContainersPerTrip.Value > 0 && oc.AverageSpeedKmph.Value > 0)
                            return OperationalCapacity.ForTruck(oc.ContainersPerTrip.Value, oc.AverageSpeedKmph.Value);
                        break;
                    default:
                        if (oc?.GenericValue.HasValue == true && oc.GenericValue.Value > 0)
                            return OperationalCapacity.ForGeneric(oc.GenericValue.Value);
                        break;
                }
            }
        }

        // Otherwise, if resource type changed or specific fields provided, build accordingly
        var type = resourceType;
        if ((type == PhysicalResourceType.FixedCrane || type == PhysicalResourceType.MobileCrane) &&
            oc?.ContainersPerHour.HasValue == true && oc.ContainersPerHour.Value > 0)
            return OperationalCapacity.ForCrane(oc!.ContainersPerHour.Value);
        if (type == PhysicalResourceType.Truck && oc?.ContainersPerTrip.HasValue == true &&
            oc.AverageSpeedKmph.HasValue && oc.ContainersPerTrip.Value > 0 && oc.AverageSpeedKmph.Value > 0)
            return OperationalCapacity.ForTruck(oc!.ContainersPerTrip.Value, oc.AverageSpeedKmph.Value);
        if (oc?.GenericValue.HasValue == true && oc.GenericValue.Value > 0)
            return OperationalCapacity.ForGeneric(oc.GenericValue.Value);

        return existing;
    }

    // Helper: infer resource type from create DTO fields
    private static PhysicalResourceType InferTypeForCreate(PhysicalResourceCreateDto dto)
    {
        // If explicit type provided, respect it
        if (!string.IsNullOrWhiteSpace(dto.PhysicalResourceType) &&
            Enum.TryParse<PhysicalResourceType>(dto.PhysicalResourceType, true, out var explicitType))
            return explicitType;

        var oc = dto.OperationalCapacity;

        // If capacity kind provided, prefer it
        if (!string.IsNullOrWhiteSpace(oc?.CapacityKind) &&
            Enum.TryParse<OperationalCapacity.CapacityKind>(oc.CapacityKind, true, out var k))
        {
            return k switch
            {
                OperationalCapacity.CapacityKind.Crane => PhysicalResourceType.FixedCrane,
                OperationalCapacity.CapacityKind.Truck => PhysicalResourceType.Truck,
                _ => PhysicalResourceType.Other
            };
        }

        // Heuristics based on provided numeric fields
        if (oc?.ContainersPerHour.HasValue == true && oc.ContainersPerHour.Value > 0)
            return PhysicalResourceType.FixedCrane;
        if (oc?.ContainersPerTrip.HasValue == true && oc.AverageSpeedKmph.HasValue && oc.ContainersPerTrip.Value > 0 &&
            oc.AverageSpeedKmph.Value > 0) return PhysicalResourceType.Truck;
        if (oc?.GenericValue.HasValue == true && oc.GenericValue.Value > 0) return PhysicalResourceType.Other;

        // Default fallback
        return PhysicalResourceType.Other;
    }

    // Helper: infer resource type on update — prefer explicit, else infer from provided capacity fields, otherwise keep existing
    private static PhysicalResourceType InferTypeForUpdate(PhysicalResourceUpdateDto dto, PhysicalResourceType existing)
    {
        // If explicit type provided, respect it
        if (!string.IsNullOrWhiteSpace(dto.PhysicalResourceType) &&
            Enum.TryParse<PhysicalResourceType>(dto.PhysicalResourceType, true, out var explicitType))
            return explicitType;

        var oc = dto.OperationalCapacity;

        // If capacity kind provided, prefer it
        if (!string.IsNullOrWhiteSpace(oc?.CapacityKind) &&
            Enum.TryParse<OperationalCapacity.CapacityKind>(oc.CapacityKind, true, out var k))
        {
            return k switch
            {
                OperationalCapacity.CapacityKind.Crane => PhysicalResourceType.FixedCrane,
                OperationalCapacity.CapacityKind.Truck => PhysicalResourceType.Truck,
                _ => existing
            };
        }

        // If fields for a crane are provided (and >0) infer crane
        if (oc?.ContainersPerHour.HasValue == true && oc.ContainersPerHour.Value > 0)
            return PhysicalResourceType.FixedCrane;

        // If fields for a truck are provided (and >0) infer truck
        if (oc?.ContainersPerTrip.HasValue == true && oc.AverageSpeedKmph.HasValue && oc.ContainersPerTrip.Value > 0 &&
            oc.AverageSpeedKmph.Value > 0) return PhysicalResourceType.Truck;

        // If a generic value provided, infer other
        if (oc?.GenericValue.HasValue == true && oc.GenericValue.Value > 0) return PhysicalResourceType.Other;

        // Otherwise keep existing
        return existing;
    }

    /// <summary>
    /// Create a new physical resource from Create DTO.
    /// </summary>
    public async Task<(PhysicalResourceDto? Created, List<string> Errors)> CreateAsync(PhysicalResourceCreateDto dto)
    {
        var errors = new List<string>();
        if (string.IsNullOrWhiteSpace(dto.PhysicalResourceId))
        {
            errors.Add("PhysicalResourceId is required");
            return (null, errors);
        }

        // If client provided an explicit physical resource type string, validate it rather than silently accepting incorrect values.
        if (!string.IsNullOrWhiteSpace(dto.PhysicalResourceType) &&
            !Enum.TryParse<PhysicalResourceType>(dto.PhysicalResourceType, true, out _))
        {
            errors.Add("Invalid PhysicalResourceType");
            return (null, errors);
        }

        // If client provided an explicit capacity kind string, validate it rather than silently accepting incorrect values.
        if (!string.IsNullOrWhiteSpace(dto.OperationalCapacity?.CapacityKind) &&
            !Enum.TryParse<OperationalCapacity.CapacityKind>(dto.OperationalCapacity.CapacityKind, true, out _))
        {
            errors.Add("Invalid CapacityKind");
            return (null, errors);
        }

        if (await _repo.PhysicalResourceExistsCode(dto.PhysicalResourceId))
        {
            errors.Add("PhysicalResource with this code already exists.");
            return (null, errors);
        }

        try
        {
            var idVo = new PhysicalResourceId(dto.PhysicalResourceId);
            var descVo = new Description(dto.Description ?? string.Empty);

            // Type: infer automatically from DTO fields when not explicitly provided
            var type = InferTypeForCreate(dto);

            // Setup time
            var setup = dto.SetupMinutes.HasValue ? SetupTime.FromMinutes(dto.SetupMinutes.Value) : new SetupTime(0);

            // Operational capacity
            var cap = BuildOperationalCapacityFor(type, dto);

            var domain = new PhysicalResource(idVo, descVo, cap, type, setup);

            // Set timestamps (UTC). CreatedAt and UpdatedAt initialized to now.
            var now = DateTime.UtcNow;
            domain.CreatedAt = now;
            domain.UpdatedAt = now;

            // Operational window: if client provided a dictionary, parse and assign
            try
            {
                var opWindow = _mapper.BuildOperationalWindow(dto.OperationalWindow);
                if (opWindow != null)
                {
                    domain.AssignOperationalWindow(opWindow);
                }
            }
            catch (Exception ex)
            {
                errors.Add($"Invalid OperationalWindow: {ex.Message}");
                return (null, errors);
            }

            // Qualifications: attach domain Qualification objects if ids present
            if (dto.QualificationsNames != null && dto.QualificationsNames.Any())
            {
                var quals = new List<Qualification>();
                var missing = new List<string>();
                foreach (var qid in dto.QualificationsNames.Where(q => !string.IsNullOrWhiteSpace(q)))
                {
                    // Try to resolve qualification by name.
                    Qualification? existingQual = null;

                    try
                    {
                        existingQual = await _qualificationRepo.GetQualificationByNameAsync(qid);
                    }
                    catch
                    {
                        existingQual = null;
                    }

                    if (existingQual == null)
                    {
                        // Keep the original token so user sees what they passed (could be id or name)
                        missing.Add(qid);
                    }
                    else
                    {
                        quals.Add(existingQual);
                    }
                }

                if (missing.Any())
                {
                    errors.AddRange(missing.Select(m => $"Qualification '{m}' does not exist"));
                    return (null, errors);
                }

                if (quals.Any()) domain.AssignQualifications(quals);
            }

            // Assigned Dock: resolve by name if present
            if (!string.IsNullOrWhiteSpace(dto.AssignedDockName))
            {
                Dock? dock = null;
                try
                {
                    // repository expects a DockName value object
                    dock = await _dockRepository.GetDockByNameAsync(DockName.Create(dto.AssignedDockName));
                }
                catch
                {
                    dock = null;
                }

                if (dock == null)
                {
                    errors.Add($"Dock '{dto.AssignedDockName}' does not exist.");
                    return (null, errors);
                }

                domain.AssignDock(dock);
            }

            // Assigned Storage Area: resolve by storage-area business id (string) if provided
            if (!string.IsNullOrWhiteSpace(dto.AssignedStorageAreaId))
            {
                StorageArea? sa = null;
                try
                {
                    var storageIdVo = new StorageId(dto.AssignedStorageAreaId);
                    sa = await _storageAreaRepository.GetStorageAreaByStorageIdAsync(storageIdVo);
                }
                catch (Exception ex)
                {
                    sa = null;
                    Console.WriteLine(ex.Message);
                }

                if (sa == null)
                {
                    errors.Add($"Storage area '{dto.AssignedStorageAreaId}' does not exist.");
                    return (null, errors);
                }

                domain.AssignStorageArea(sa);
            }

            // Debug: log assigned dock before calling repository
            try
            {
                Console.WriteLine($"[PhysicalResourceService.CreateAsync] Domain AssignedDock='{domain.GetAssignedDock()?.GetDockName().Value}' for PhysicalResourceId='{domain.GetPhysicalResourceId().Value}'");
            }
            catch { }

            var added = await _repo.Add(domain);
            if (added == null)
            {
                errors.Add("Failed to create resource.");
                return (null, errors);
            }

            return (_mapper.ToDto(added), errors);
        }
        catch (Exception ex)
        {
            // Include inner exception when available for debugging purposes so callers can see the DB error
            var detailed = ex.InnerException != null ? ex.InnerException.Message : ex.ToString();
            errors.Add(detailed);
            return (null, errors);
        }
    }

    /// <summary>
    /// Update using Update DTO (business id is immutable and passed separately).
    /// </summary>
    public async Task<(PhysicalResourceDto? Updated, List<string> Errors)> UpdateAsync(string currentCode,
        PhysicalResourceUpdateDto dto)
    {
        var errors = new List<string>();
        var existing = await _repo.GetPhysicalResourceByIdAsync(currentCode);
        if (existing == null)
        {
            errors.Add("Not found");
            return (null, errors);
        }

        // If client provided an explicit physical resource type string on update, validate it.
        if (!string.IsNullOrWhiteSpace(dto.PhysicalResourceType) &&
            !Enum.TryParse<PhysicalResourceType>(dto.PhysicalResourceType, true, out _))
        {
            errors.Add("Invalid PhysicalResourceType");
            return (null, errors);
        }

        // If client provided an explicit capacity kind string on update, validate it.
        if (!string.IsNullOrWhiteSpace(dto.OperationalCapacity?.CapacityKind) &&
            !Enum.TryParse<OperationalCapacity.CapacityKind>(dto.OperationalCapacity.CapacityKind, true, out _))
        {
            errors.Add("Invalid CapacityKind");
            return (null, errors);
        }

        // Description
        if (!string.IsNullOrWhiteSpace(dto.Description)) existing.ChangeDescription(new Description(dto.Description));

        // Setup
        if (dto.SetupMinutes.HasValue) existing.ChangeSetupTime(SetupTime.FromMinutes(dto.SetupMinutes.Value));

        // Type
        // Infer the type: prefer explicit request, else infer from provided capacity fields, otherwise keep existing
        PhysicalResourceType type = InferTypeForUpdate(dto, existing.GetResourceType());

        // Operational capacity
        try
        {
            var newCap = BuildOperationalCapacityForUpdate(type, dto, existing.GetOperationalCapacity());
            // Preserve CreatedAt and set UpdatedAt
            var prevCreated = existing.GetCreatedAt();

            // Preserve current assignments so update won't clear them if DTO doesn't include assignment fields
            var prevAssignedDock = existing.GetAssignedDock();
            var prevAssignedStorageArea = existing.GetAssignedStorageArea();
            var prevOperationalWindow = existing.GetOperationalWindow();

            existing = new PhysicalResource(existing.GetPhysicalResourceId(), existing.GetDescription(), newCap, type,
                existing.GetSetupTime()) { Id = existing.Id };
            existing.CreatedAt = prevCreated;
            existing.UpdatedAt = DateTime.UtcNow;

            // Reapply previous assignments if DTO did not explicitly change them
            try
            {
                if (string.IsNullOrWhiteSpace(dto.AssignedDockName) && prevAssignedDock != null)
                {
                    existing.AssignDock(prevAssignedDock);
                }
            }
            catch { /* ignore assignment failures */ }

            try
            {
                if (string.IsNullOrWhiteSpace(dto.AssignedStorageAreaId) && prevAssignedStorageArea != null)
                {
                    existing.AssignStorageArea(prevAssignedStorageArea);
                }
            }
            catch { /* ignore assignment failures */ }

            // OperationalWindow: if DTO didn't include OperationalWindow, preserve previous; if included, parse and apply or unassign
            try
            {
                if (dto.OperationalWindow == null)
                {
                    if (prevOperationalWindow != null) existing.AssignOperationalWindow(prevOperationalWindow);
                }
                else
                {
                    var opWindow = _mapper.BuildOperationalWindow(dto.OperationalWindow);
                    if (opWindow != null) existing.AssignOperationalWindow(opWindow);
                    else existing.UnassignOperationalWindow();
                }
            }
            catch (Exception ex)
            {
                errors.Add($"Invalid OperationalWindow: {ex.Message}");
                return (null, errors);
            }
        }
        catch (Exception ex)
        {
            errors.Add(ex.Message);
            return (null, errors);
        }

        // Qualifications
        if (dto.Qualifications != null)
        {
            var quals = new List<Qualification>();
            var missing = new List<string>();
            foreach (var qid in dto.Qualifications.Where(q => !string.IsNullOrWhiteSpace(q)))
            {
                // Try to resolve qualification by QualificationId first, then by name as a fallback.
                Qualification? existingQual = null;
                try
                {
                    existingQual = await _qualificationRepo.GetQualificationByQualificationIdAsync(qid);
                }
                catch
                {
                    existingQual = null;
                }

                if (existingQual == null)
                {
                    try
                    {
                        existingQual = await _qualificationRepo.GetQualificationByNameAsync(qid);
                    }
                    catch
                    {
                        existingQual = null;
                    }
                }

                if (existingQual == null)
                {
                    missing.Add(qid);
                }
                else
                {
                    quals.Add(existingQual);
                }
            }

            if (missing.Any())
            {
                errors.AddRange(missing.Select(m => $"Qualification '{m}' does not exist"));
                return (null, errors);
            }

            existing.AssignQualifications(quals);
        }

        // Assigned Dock: resolve by name if present
        if (!string.IsNullOrWhiteSpace(dto.AssignedDockName) &&
            !string.Equals(dto.AssignedDockName, existing.GetAssignedDock()?.GetDockName().Value, StringComparison.OrdinalIgnoreCase))
        {
            Dock? dock = null;
            try
            {
                // repository expects a DockName value object
                dock = await _dockRepository.GetDockByNameAsync(DockName.Create(dto.AssignedDockName));
            }
            catch
            {
                dock = null;
            }

            if (dock == null)
            {
                errors.Add($"Dock '{dto.AssignedDockName}' does not exist.");
                return (null, errors);
            }

            existing.AssignDock(dock);
        }

        // Assigned Storage Area: accept business id/code (string) and resolve to domain StorageArea when changed
        if (!string.IsNullOrWhiteSpace(dto.AssignedStorageAreaId) &&
            !string.Equals(dto.AssignedStorageAreaId, existing.GetAssignedStorageArea()?.StorageId.Value, StringComparison.OrdinalIgnoreCase))
        {
            StorageArea? sa = null;
            try
            {
                var storageIdVo = new StorageId(dto.AssignedStorageAreaId);
                sa = await _storageAreaRepository.GetStorageAreaByStorageIdAsync(storageIdVo);
            }
            catch (Exception ex)
            {
                sa = null;
                Console.WriteLine(ex.Message);
            }

            if (sa == null)
            {
                errors.Add($"Storage area '{dto.AssignedStorageAreaId}' does not exist.");
                return (null, errors);
            }

            existing.AssignStorageArea(sa);
        }

        var updatedDomain = await _repo.Update(currentCode, existing, errors);

        // Debug: log assigned dock after update domain creation and before repository update
        try
        {
            Console.WriteLine($"[PhysicalResourceService.UpdateAsync] Domain AssignedDock='{existing.GetAssignedDock()?.GetDockName().Value}' for PhysicalResourceId='{existing.GetPhysicalResourceId().Value}'");
        }
        catch { }

        if (updatedDomain == null) return (null, errors);
        var updatedDto = _mapper.ToDto(updatedDomain);
        if (string.IsNullOrWhiteSpace(updatedDto.AssignedDockName) && !string.IsNullOrWhiteSpace(dto.AssignedDockName))
            updatedDto.AssignedDockName = dto.AssignedDockName;
        return (updatedDto, errors);
    }

    /// <summary>
    /// Get all physical resources as DTOs.
    /// </summary>
    public async Task<(List<PhysicalResourceDto> Results, List<string> Errors)> GetAllAsync()
    {
        var errors = new List<string>();
        try
        {
            var domains = await _repo.GetPhysicalResourcesAsync();
            var dtos = domains.Select(_mapper.ToDto).ToList();
            return (dtos, errors);
        }
        catch (Exception ex)
        {
            errors.Add(ex.Message);
            return (new List<PhysicalResourceDto>(), errors);
        }
    }

    /// <summary>
    /// Get by business code.
    /// </summary>
    public async Task<(PhysicalResourceDto? Result, List<string> Errors)> GetByIdAsync(string id)
    {
        var errors = new List<string>();
        if (string.IsNullOrWhiteSpace(id))
        {
            errors.Add("Invalid id");
            return (null, errors);
        }

        var d = await _repo.GetPhysicalResourceByIdAsync(id);
        if (d == null)
        {
            errors.Add("Not found");
            return (null, errors);
        }

        return (_mapper.ToDto(d), errors);
    }

    /// <summary>
    /// Deactivate (soft) by business code.
    /// </summary>
    public async Task<(PhysicalResourceDto? Result, List<string> Errors)> DeactivateAsync(string id)
    {
        var errors = new List<string>();
        if (string.IsNullOrWhiteSpace(id))
        {
            errors.Add("Invalid id");
            return (null, errors);
        }

        var existing = await _repo.GetPhysicalResourceByIdAsync(id);
        if (existing == null)
        {
            errors.Add("Not found");
            return (null, errors);
        }

        var updated = await _repo.Deactivate(existing);
        if (updated == null)
        {
            errors.Add("Failed to deactivate");
            return (null, errors);
        }

        return (_mapper.ToDto(updated), errors);
    }

    /// <summary>
    /// Activate by business code.
    /// </summary>
    public async Task<(PhysicalResourceDto? Result, List<string> Errors)> ActivateAsync(string id)
    {
        var errors = new List<string>();
        if (string.IsNullOrWhiteSpace(id))
        {
            errors.Add("Invalid id");
            return (null, errors);
        }

        var existing = await _repo.GetPhysicalResourceByIdAsync(id);
        if (existing == null)
        {
            errors.Add("Not found");
            return (null, errors);
        }

        var updated = await _repo.Activate(existing);
        if (updated == null)
        {
            errors.Add("Failed to activate");
            return (null, errors);
        }

        return (_mapper.ToDto(updated), errors);
    }

    /// <summary>
    /// Get physical resources assigned to a dock name (string) rather than numeric id.
    /// </summary>
    public async Task<(List<PhysicalResourceDto> Results, List<string> Errors)> GetByAssignedDockAsync(string dockName)
    {
        var errors = new List<string>();
        try
        {
            var domains = await _repo.GetPhysicalResourcesByAssignedDockAsync(dockName);
            var dtos = domains.Select(_mapper.ToDto).ToList();
            return (dtos, errors);
        }
        catch (Exception ex)
        {
            errors.Add(ex.Message);
            return (new List<PhysicalResourceDto>(), errors);
        }
    }

    /// <summary>
    /// Get physical resources assigned to a storage area id.
    /// </summary>
    public async Task<(List<PhysicalResourceDto> Results, List<string> Errors)> GetByAssignedStorageAreaAsync(
        long storageAreaId)
    {
        var errors = new List<string>();
        try
        {
            var domains = await _repo.GetPhysicalResourcesByAssignedStorageAreaAsync(storageAreaId);
            var dtos = domains.Select(_mapper.ToDto).ToList();
            return (dtos, errors);
        }
        catch (Exception ex)
        {
            errors.Add(ex.Message);
            return (new List<PhysicalResourceDto>(), errors);
        }
    }

    /// <summary>
    /// Get cranes (fixed or mobile) assigned to a dock id (string representation of DockId).
    /// </summary>
    public async Task<(List<PhysicalResourceDto> Results, List<string> Errors)> GetCranesByAssignedDockAsync(string dockId)
    {
        var errors = new List<string>();
        if (string.IsNullOrWhiteSpace(dockId))
        {
            errors.Add("Invalid dock id");
            return (new List<PhysicalResourceDto>(), errors);
        }

        try
        {
            var domains = await _repo.GetCranesByAssignedDockAsync(dockId);
            var dtos = domains.Select(_mapper.ToDto).ToList();
            return (dtos, errors);
        }
        catch (Exception ex)
        {
            errors.Add(ex.Message);
            return (new List<PhysicalResourceDto>(), errors);
        }
    }
}