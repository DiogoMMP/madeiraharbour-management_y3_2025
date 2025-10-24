using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading.Tasks;
using DataModel.DTO;
using Domain.Repository;
using DataModel.Mapper;
using Domain.Model.PhysicalResource.Entities;
using Domain.Model.PhysicalResource.ValueObjects;
using Domain.Model.Qualification.Entities;
using Domain.Model.Shared;

namespace Application.Services;

public class PhysicalResourceService(IPhysicalResourceRepository repo, PhysicalResourceMapper mapper)
{
    private readonly IPhysicalResourceRepository _repo = repo;
    private readonly PhysicalResourceMapper _mapper = mapper;

    // Helper to convert domain to DTO
    private static PhysicalResourceDto ToDto(PhysicalResource d)
    {
        var oc = d.GetOperationalCapacity();
        OperationalCapacityDto? ocDto = null;
        if (oc != null)
        {
            ocDto = new OperationalCapacityDto
            {
                CapacityKind = oc.Kind.ToString(),
                GenericValue = oc.GenericValue,
                ContainersPerHour = oc.ContainersPerHour,
                ContainersPerTrip = oc.ContainersPerTrip,
                AverageSpeedKmph = oc.AverageSpeedKmph
            };
        }

        return new PhysicalResourceDto
        {
            Id = d.Id,
            PhysicalResourceId = d.GetPhysicalResourceId()?.Value ?? string.Empty,
            Description = d.GetDescription()?.Value,
            PhysicalResourceType = d.GetResourceType().ToString(),
            PhysicalResourceStatus = d.GetStatus().ToString(),
            SetupMinutes = d.GetSetupTime().Minutes,
            OperationalCapacity = ocDto,
            AssignedDockId = d.GetAssignedDock()?.Id,
            AssignedStorageAreaId = d.GetAssignedStorageArea()?.Id,
            QualificationIds = d.GetQualificationsList()?.Select(q => q.GetQualificationId()).ToList()
        };
    }

    private static OperationalCapacity BuildOperationalCapacityFor(PhysicalResourceType resourceType, PhysicalResourceCreateDto dto)
    {
        // Prefer explicit CapacityKind if provided
        if (!string.IsNullOrWhiteSpace(dto.CapacityKind))
        {
            if (Enum.TryParse<OperationalCapacity.CapacityKind>(dto.CapacityKind, true, out var k))
            {
                switch (k)
                {
                    case OperationalCapacity.CapacityKind.Crane:
                        if (dto.ContainersPerHour.HasValue) return OperationalCapacity.ForCrane(dto.ContainersPerHour.Value);
                        break;
                    case OperationalCapacity.CapacityKind.Truck:
                        if (dto.ContainersPerTrip.HasValue && dto.AverageSpeedKmph.HasValue) return OperationalCapacity.ForTruck(dto.ContainersPerTrip.Value, dto.AverageSpeedKmph.Value);
                        break;
                    default:
                        if (dto.GenericValue.HasValue) return OperationalCapacity.ForGeneric(dto.GenericValue.Value);
                        break;
                }
            }
        }

        // Otherwise use resourceType-based required fields
        return resourceType switch
        {
            PhysicalResourceType.FixedCrane or PhysicalResourceType.MobileCrane => dto.ContainersPerHour.HasValue ? OperationalCapacity.ForCrane(dto.ContainersPerHour.Value) : OperationalCapacity.ForCrane(1.0),
            PhysicalResourceType.Truck => (dto.ContainersPerTrip.HasValue && dto.AverageSpeedKmph.HasValue) ? OperationalCapacity.ForTruck(dto.ContainersPerTrip.Value, dto.AverageSpeedKmph.Value) : OperationalCapacity.ForTruck(1, 10.0),
            _ => dto.GenericValue.HasValue ? OperationalCapacity.ForGeneric(dto.GenericValue.Value) : OperationalCapacity.ForGeneric(1)
        };
    }

    private static OperationalCapacity BuildOperationalCapacityForUpdate(PhysicalResourceType resourceType, PhysicalResourceUpdateDto dto, OperationalCapacity existing)
    {
        // If no changes provided, return existing
        if (dto == null) return existing;

        // If capacity fields provided prefer them
        if (!string.IsNullOrWhiteSpace(dto.CapacityKind))
        {
            if (Enum.TryParse<OperationalCapacity.CapacityKind>(dto.CapacityKind, true, out var k))
            {
                switch (k)
                {
                    case OperationalCapacity.CapacityKind.Crane:
                        if (dto.ContainersPerHour.HasValue) return OperationalCapacity.ForCrane(dto.ContainersPerHour.Value);
                        break;
                    case OperationalCapacity.CapacityKind.Truck:
                        if (dto.ContainersPerTrip.HasValue && dto.AverageSpeedKmph.HasValue) return OperationalCapacity.ForTruck(dto.ContainersPerTrip.Value, dto.AverageSpeedKmph.Value);
                        break;
                    default:
                        if (dto.GenericValue.HasValue) return OperationalCapacity.ForGeneric(dto.GenericValue.Value);
                        break;
                }
            }
        }

        // Otherwise, if resource type changed or specific fields provided, build accordingly
        var type = resourceType;
        if ((type == PhysicalResourceType.FixedCrane || type == PhysicalResourceType.MobileCrane) && dto.ContainersPerHour.HasValue)
            return OperationalCapacity.ForCrane(dto.ContainersPerHour.Value);
        if (type == PhysicalResourceType.Truck && dto.ContainersPerTrip.HasValue && dto.AverageSpeedKmph.HasValue)
            return OperationalCapacity.ForTruck(dto.ContainersPerTrip.Value, dto.AverageSpeedKmph.Value);
        if (dto.GenericValue.HasValue) return OperationalCapacity.ForGeneric(dto.GenericValue.Value);

        return existing;
    }

    /// <summary>
    /// Create a new physical resource from Create DTO.
    /// </summary>
    public async Task<(PhysicalResourceDto? Created, List<string> Errors)> CreateAsync(PhysicalResourceCreateDto dto)
    {
        var errors = new List<string>();
        if (dto == null || string.IsNullOrWhiteSpace(dto.PhysicalResourceId))
        {
            errors.Add("PhysicalResourceId is required");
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

            // Type
            var type = PhysicalResourceType.Other;
            if (!string.IsNullOrWhiteSpace(dto.PhysicalResourceType) && Enum.TryParse<PhysicalResourceType>(dto.PhysicalResourceType, true, out var pType))
                type = pType;

            // Setup time
            var setup = dto.SetupMinutes.HasValue ? SetupTime.FromMinutes(dto.SetupMinutes.Value) : new SetupTime(0);

            // Operational capacity
            var cap = BuildOperationalCapacityFor(type, dto);

            var domain = new PhysicalResource(idVo, descVo, cap, type, setup);

            // Qualifications: attach domain Qualification objects if q ids present
            if (dto.QualificationIds != null && dto.QualificationIds.Any())
            {
                var quals = new List<Qualification>();
                foreach (var qid in dto.QualificationIds)
                {
                    try { quals.Add(new Qualification(qid, "Imported qualification")); } catch { }
                }
                if (quals.Any()) domain.AssignQualifications(quals);
            }

            var added = await _repo.Add(domain);
            if (added == null) { errors.Add("Failed to create resource."); return (null, errors); }
            return (ToDto(added), errors);
        }
        catch (Exception ex)
        {
            errors.Add(ex.Message);
            return (null, errors);
        }
    }

    /// <summary>
    /// Update using Update DTO (business id is immutable and passed separately).
    /// </summary>
    public async Task<(PhysicalResourceDto? Updated, List<string> Errors)> UpdateAsync(string currentCode, PhysicalResourceUpdateDto dto)
    {
        var errors = new List<string>();
        var existing = await _repo.GetPhysicalResourceByIdAsync(currentCode);
        if (existing == null) { errors.Add("Not found"); return (null, errors); }

        // Description
        if (!string.IsNullOrWhiteSpace(dto.Description)) existing.ChangeDescription(new Description(dto.Description));

        // Setup
        if (dto.SetupMinutes.HasValue) existing.ChangeSetupTime(SetupTime.FromMinutes(dto.SetupMinutes.Value));

        // Type
        PhysicalResourceType type = existing.GetResourceType();
        if (!string.IsNullOrWhiteSpace(dto.PhysicalResourceType) && Enum.TryParse<PhysicalResourceType>(dto.PhysicalResourceType, true, out var parsed))
            type = parsed;

        // Operational capacity
        try
        {
            var newCap = BuildOperationalCapacityForUpdate(type, dto, existing.GetOperationalCapacity());
            existing = new PhysicalResource(existing.GetPhysicalResourceId(), existing.GetDescription(), newCap, type, existing.GetSetupTime()) { Id = existing.Id };
            // Reassign qualifications and assignments if needed
        }
        catch (Exception ex)
        {
            errors.Add(ex.Message);
            return (null, errors);
        }

        // Qualifications
        if (dto.QualificationIds != null)
        {
            var quals = new List<Qualification>();
            foreach (var qid in dto.QualificationIds)
            {
                try { quals.Add(new Qualification(qid, "Updated qualification")); } catch { }
            }
            existing.AssignQualifications(quals);
        }

        var updatedDomain = await _repo.Update(currentCode, existing, errors);
        if (updatedDomain == null) return (null, errors);
        return (ToDto(updatedDomain), errors);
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
            var dtos = domains.Select(ToDto).ToList();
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
        if (d == null) { errors.Add("Not found"); return (null, errors); }
        return (ToDto(d), errors);
    }

    /// <summary>
    /// Deactivate (soft) by business code.
    /// </summary>
    public async Task<(PhysicalResourceDto? Result, List<string> Errors)> DeactivateAsync(string id)
    {
        var errors = new List<string>();
        if (string.IsNullOrWhiteSpace(id)) { errors.Add("Invalid id"); return (null, errors); }

        var existing = await _repo.GetPhysicalResourceByIdAsync(id);
        if (existing == null) { errors.Add("Not found"); return (null, errors); }

        var updated = await _repo.Deactivate(existing);
        if (updated == null) { errors.Add("Failed to deactivate"); return (null, errors); }

        return (ToDto(updated), errors);
    }

    /// <summary>
    /// Activate by business code.
    /// </summary>
    public async Task<(PhysicalResourceDto? Result, List<string> Errors)> ActivateAsync(string id)
    {
        var errors = new List<string>();
        if (string.IsNullOrWhiteSpace(id)) { errors.Add("Invalid id"); return (null, errors); }

        var existing = await _repo.GetPhysicalResourceByIdAsync(id);
        if (existing == null) { errors.Add("Not found"); return (null, errors); }

        var updated = await _repo.Activate(existing);
        if (updated == null) { errors.Add("Failed to activate"); return (null, errors); }

        return (ToDto(updated), errors);
    }

    /// <summary>
    /// Search by description.
    /// </summary>
    public async Task<(List<PhysicalResourceDto> Results, List<string> Errors)> SearchByDescriptionAsync(string description)
    {
        var errors = new List<string>();
        if (string.IsNullOrWhiteSpace(description)) return (new List<PhysicalResourceDto>(), errors);

        var domains = await _repo.GetPhysicalResourcesByDescriptionAsync(description);
        return (domains.Select(ToDto).ToList(), errors);
    }

    public async Task<(List<PhysicalResourceDto> Results, List<string> Errors)> GetByTypeAsync(PhysicalResourceType type)
    {
        var errors = new List<string>();
        var domains = await _repo.GetPhysicalResourcesByTypeAsync(type);
        return (domains.Select(ToDto).ToList(), errors);
    }

    public async Task<(List<PhysicalResourceDto> Results, List<string> Errors)> GetByStatusAsync(PhysicalResourceStatus status)
    {
        var errors = new List<string>();
        var domains = await _repo.GetPhysicalResourcesByStatusAsync(status);
        return (domains.Select(ToDto).ToList(), errors);
    }

    public async Task<(List<PhysicalResourceDto> Results, List<string> Errors)> GetByAssignedDockAsync(long dockId)
    {
        var errors = new List<string>();
        var domains = await _repo.GetPhysicalResourcesByAssignedDockAsync(dockId);
        return (domains.Select(ToDto).ToList(), errors);
    }

    public async Task<(List<PhysicalResourceDto> Results, List<string> Errors)> GetByAssignedStorageAreaAsync(long storageAreaId)
    {
        var errors = new List<string>();
        var domains = await _repo.GetPhysicalResourcesByAssignedStorageAreaAsync(storageAreaId);
        return (domains.Select(ToDto).ToList(), errors);
    }

    public async Task<(List<PhysicalResourceDto> Results, List<string> Errors)> GetByQualificationsAsync(List<string> qualificationIds)
    {
        var errors = new List<string>();
        if (qualificationIds == null || !qualificationIds.Any()) return (new List<PhysicalResourceDto>(), errors);

        var qlist = new List<Qualification>();
        foreach (var qid in qualificationIds)
        {
            if (string.IsNullOrWhiteSpace(qid)) continue;
            try { qlist.Add(new Qualification(qid, "Query Qualification")); } catch { }
        }

        if (!qlist.Any()) return (new List<PhysicalResourceDto>(), errors);

        var domains = await _repo.GetPhysicalResourcesByQualificationAsync(qlist);
        return (domains.Select(ToDto).ToList(), errors);
    }
}
