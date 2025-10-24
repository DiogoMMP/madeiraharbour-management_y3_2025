using Microsoft.AspNetCore.Mvc;
using Application.Services;
using DataModel.DTO;
using System.Threading.Tasks;
using System.Collections.Generic;
using System.Linq;
using Domain.Repository;
using Domain.Model.PhysicalResource.ValueObjects;
using Domain.Model.PhysicalResource.Entities;
using Domain.Model.Shared;

namespace Api.routes
{
    [Route("api/[controller]")]
    [ApiController]
    public class PhysicalResourceController : ControllerBase
    {
        private readonly PhysicalResourceService _service;
        private readonly IPhysicalResourceRepository _repo;

        public PhysicalResourceController(PhysicalResourceService service, IPhysicalResourceRepository repo)
        {
            _service = service;
            _repo = repo;
        }

        /// <summary>
        /// Get all physical resources (minimal DTO: code + description).
        /// </summary>
        [HttpGet]
        public async Task<IActionResult> GetAll()
        {
            var domains = await _repo.GetPhysicalResourcesAsync();
            var dtos = new List<PhysicalResourceDto>();
            foreach (var d in domains)
            {
                var code = d.GetPhysicalResourceId()?.Value ?? string.Empty;
                var desc = d.GetDescription()?.Value;
                dtos.Add(new PhysicalResourceDto(code, desc));
            }
            return Ok(dtos);
        }

        /// <summary>
        /// Get a single physical resource by its business code.
        /// </summary>
        [HttpGet("{id}")]
        public async Task<IActionResult> GetById([FromRoute] string id)
        {
            if (string.IsNullOrWhiteSpace(id)) return BadRequest(new { Errors = new[] { "Invalid id" } });

            var domain = await _repo.GetPhysicalResourceByIdAsync(id);
            if (domain == null) return NotFound();

            var dto = new PhysicalResourceDto(domain.GetPhysicalResourceId()?.Value ?? id, domain.GetDescription()?.Value);
            return Ok(dto);
        }

        /// <summary>
        /// Create a new physical resource. Minimal creation uses generic capacity and Other type when not provided.
        /// </summary>
        [HttpPost]
        public async Task<IActionResult> Create([FromBody] PhysicalResourceDto dto)
        {
            if (dto == null || string.IsNullOrWhiteSpace(dto.PhysicalResourceId))
                return BadRequest(new { Errors = new[] { "Invalid payload: PhysicalResourceCode is required." } });

            // Prevent duplicate codes
            if (await _repo.PhysicalResourceExistsCode(dto.PhysicalResourceId))
                return Conflict(new { Errors = new[] { "PhysicalResource with this code already exists." } });

            // Minimal creation: Generic capacity and Other type
            var idVo = new PhysicalResourceId(dto.PhysicalResourceId);
            var descVo = new Description(dto.Description ?? string.Empty);
            var cap = OperationalCapacity.ForGeneric(1);
            var domain = new PhysicalResource(idVo, descVo, cap, PhysicalResourceType.Other);

            var added = await _repo.Add(domain);
            if (added == null) return StatusCode(500, new { Errors = new[] { "Failed to create resource." } });

            var resultDto = new PhysicalResourceDto(added.GetPhysicalResourceId()?.Value ?? dto.PhysicalResourceId, added.GetDescription()?.Value);
            return CreatedAtAction(nameof(GetById), new { id = resultDto.PhysicalResourceId }, resultDto);
        }

        /// <summary>
        /// Update an existing physical resource identified by its business code.
        /// The business identifier (PhysicalResourceCode) cannot be changed.
        /// </summary>
        [HttpPut("update/{currentCode}")]
        public async Task<IActionResult> Update([FromRoute] string currentCode, [FromBody] PhysicalResourceUpdateDto dto)
        {
            // Controller-level validation: business identifier (code) cannot change
            if (dto == null) return BadRequest(new { Errors = new[] { "Invalid payload" } });

            var (updated, errors) = await _service.UpdateAsync(currentCode, dto);

            if (errors != null && errors.Count > 0)
            {
                if (errors.Contains("Not found") || errors.Contains("Current resource not found"))
                    return NotFound(new { Errors = errors });
                return BadRequest(new { Errors = errors });
            }

            if (updated == null)
                return StatusCode(500, new { Errors = new[] { "Failed to update resource." } });

            return Ok(updated);
        }

        /// <summary>
        /// Deactivate (soft-delete) a resource by its business code.
        /// This endpoint intentionally does not delete the DB record; it only sets the resource status to Inactive.
        /// </summary>
        [HttpPut("deactivate/{id}")]
        public async Task<IActionResult> Deactivate([FromRoute] string id)
        {
            if (string.IsNullOrWhiteSpace(id)) return BadRequest(new { Errors = new[] { "Invalid id" } });

            var existing = await _repo.GetPhysicalResourceByIdAsync(id);
            if (existing == null) return NotFound();

            var updated = await _repo.Deactivate(existing);
            if (updated == null) return StatusCode(500, new { Errors = new[] { "Failed to deactivate resource." } });

            var dto = new PhysicalResourceDto(updated.GetPhysicalResourceId()?.Value ?? id, updated.GetDescription()?.Value);
            return Ok(dto);
        }

        /// <summary>
        /// Search a physical resource by its business id using query parameter `id`.
        /// Returns a single DTO or 404 if not found.
        /// </summary>
        [HttpGet("search")]
        public async Task<IActionResult> Search([FromQuery] string? code, [FromQuery] string? description, [FromQuery] string? type, [FromQuery] string? status)
        {
            // Require at least one filter to avoid returning everything accidentally
            if (string.IsNullOrWhiteSpace(code) && string.IsNullOrWhiteSpace(description) && string.IsNullOrWhiteSpace(type) && string.IsNullOrWhiteSpace(status))
                return BadRequest(new { Errors = new[] { "At least one query parameter (code, description, type, status) is required" } });

            // Parse enums once
            PhysicalResourceType? parsedType = null;
            if (!string.IsNullOrWhiteSpace(type))
            {
                if (!Enum.TryParse<PhysicalResourceType>(type, true, out var pType))
                    return BadRequest(new { Errors = new[] { "Invalid type" } });
                parsedType = pType;
            }

            PhysicalResourceStatus? parsedStatus = null;
            if (!string.IsNullOrWhiteSpace(status))
            {
                if (!Enum.TryParse<PhysicalResourceStatus>(status, true, out var pStatus))
                    return BadRequest(new { Errors = new[] { "Invalid status" } });
                parsedStatus = pStatus;
            }

            // Load all domain objects and filter in-memory. Repository provides targeted queries, but
            // combining filters server-side is simpler and safe for expected dataset sizes.
            var domains = await _repo.GetPhysicalResourcesAsync();

            var filtered = domains.Where(d =>
                (string.IsNullOrWhiteSpace(code) || string.Equals(d.GetPhysicalResourceId()?.Value, code, System.StringComparison.OrdinalIgnoreCase))
                && (string.IsNullOrWhiteSpace(description) || (d.GetDescription()?.Value != null && d.GetDescription().Value.IndexOf(description, System.StringComparison.OrdinalIgnoreCase) >= 0))
                && (!parsedType.HasValue || d.GetResourceType() == parsedType.Value)
                && (!parsedStatus.HasValue || d.GetStatus() == parsedStatus.Value)
            ).ToList();

            var dtos = filtered.Select(d => new PhysicalResourceDto(d.GetPhysicalResourceId()?.Value ?? string.Empty, d.GetDescription()?.Value)).ToList();
            return Ok(dtos);
        }

        /// <summary>
        /// Get physical resources by type (FixedCrane, MobileCrane, Truck, Other).
        /// </summary>
        [HttpGet("type/{type}")]
        public async Task<IActionResult> GetByType([FromRoute] string type)
        {
            if (string.IsNullOrWhiteSpace(type)) return BadRequest(new { Errors = new[] { "type is required" } });
            if (!Enum.TryParse<PhysicalResourceType>(type, true, out var parsed))
                return BadRequest(new { Errors = new[] { "Invalid type" } });

            var result = await _repo.GetPhysicalResourcesByTypeAsync(parsed);
            var dtos = result.Select(d => new PhysicalResourceDto(d.GetPhysicalResourceId()?.Value ?? string.Empty, d.GetDescription()?.Value)).ToList();
            return Ok(dtos);
        }

        /// <summary>
        /// Get physical resources by status (Active, Inactive, UnderMaintenance).
        /// </summary>
        [HttpGet("status/{status}")]
        public async Task<IActionResult> GetByStatus([FromRoute] string status)
        {
            if (string.IsNullOrWhiteSpace(status)) return BadRequest(new { Errors = new[] { "status is required" } });
            if (!Enum.TryParse<PhysicalResourceStatus>(status, true, out var parsed))
                return BadRequest(new { Errors = new[] { "Invalid status" } });

            var result = await _repo.GetPhysicalResourcesByStatusAsync(parsed);
            var dtos = result.Select(d => new PhysicalResourceDto(d.GetPhysicalResourceId()?.Value ?? string.Empty, d.GetDescription()?.Value)).ToList();
            return Ok(dtos);
        }

        /// <summary>
        /// Get physical resources assigned to a specific dock id (database pk of dock).
        /// </summary>
        [HttpGet("assigned/dock/{dockId:long}")]
        public async Task<IActionResult> GetByAssignedDock([FromRoute] long dockId)
        {
            var result = await _repo.GetPhysicalResourcesByAssignedDockAsync(dockId);
            var dtos = result.Select(d => new PhysicalResourceDto(d.GetPhysicalResourceId()?.Value ?? string.Empty, d.GetDescription()?.Value)).ToList();
            return Ok(dtos);
        }

        /// <summary>
        /// Get physical resources assigned to a specific storage area id (database pk of storage area).
        /// </summary>
        [HttpGet("assigned/storage/{storageAreaId:long}")]
        public async Task<IActionResult> GetByAssignedStorageArea([FromRoute] long storageAreaId)
        {
            var result = await _repo.GetPhysicalResourcesByAssignedStorageAreaAsync(storageAreaId);
            var dtos = result.Select(d => new PhysicalResourceDto(d.GetPhysicalResourceId()?.Value ?? string.Empty, d.GetDescription()?.Value)).ToList();
            return Ok(dtos);
        }

        /// <summary>
        /// Returns resources that require any of the provided qualification ids.
        /// The body should be a JSON array of qualification id strings.
        /// </summary>
        [HttpPost("byQualifications")]
        public async Task<IActionResult> GetByQualifications([FromBody] List<string>? qualificationIds)
        {
            if (qualificationIds == null || !qualificationIds.Any()) return BadRequest(new { Errors = new[] { "qualificationIds are required" } });

            // Build domain Qualification instances. Use a safe placeholder name for query (name validation requires at least two words)
            var qlist = new List<Domain.Model.Qualification.Entities.Qualification>();
            foreach (var qid in qualificationIds)
            {
                if (string.IsNullOrWhiteSpace(qid)) continue;
                try
                {
                    var q = new Domain.Model.Qualification.Entities.Qualification(qid, "Query Qualification");
                    qlist.Add(q);
                }
                catch
                {
                    // if the id is invalid according to VO rules, skip it
                }
            }

            if (!qlist.Any()) return BadRequest(new { Errors = new[] { "No valid qualification ids provided" } });

            var result = await _repo.GetPhysicalResourcesByQualificationAsync(qlist);
            var dtos = result.Select(d => new PhysicalResourceDto(d.GetPhysicalResourceId()?.Value ?? string.Empty, d.GetDescription()?.Value)).ToList();
            return Ok(dtos);
        }

        /// <summary>
        /// Activate a previously deactivated resource by its business code.
        /// </summary>
        [HttpPut("activate/{id}")]
        public async Task<IActionResult> Activate([FromRoute] string id)
        {
            if (string.IsNullOrWhiteSpace(id)) return BadRequest(new { Errors = new[] { "Invalid id" } });

            var existing = await _repo.GetPhysicalResourceByIdAsync(id);
            if (existing == null) return NotFound();

            var updated = await _repo.Activate(existing);
            if (updated == null) return StatusCode(500, new { Errors = new[] { "Failed to activate resource." } });

            var dto = new PhysicalResourceDto(updated.GetPhysicalResourceId()?.Value ?? id, updated.GetDescription()?.Value);
            return Ok(dto);
        }
    }
}
