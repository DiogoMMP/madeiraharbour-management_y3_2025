using Microsoft.AspNetCore.Mvc;
using Application.Services;
using DataModel.DTO;
using Microsoft.AspNetCore.Authorization; 

using Domain.Model.PhysicalResource.ValueObjects;

namespace Api.routes
{
    [Route("api/[controller]")]
    [ApiController]
    [Authorize(Roles = "Admin, LogisticsOperator")]
    public class PhysicalResourceController : ControllerBase
    {
        private readonly PhysicalResourceService _service;

        public PhysicalResourceController(PhysicalResourceService service)
        {
            _service = service;
        }

        /// <summary>
        /// Get all physical resources (minimal DTO: code + description).
        /// </summary>
        [HttpGet]
        public async Task<ActionResult<IEnumerable<PhysicalResourceDto>>> GetAll()
        {
            var (results, errors) = await _service.GetAllAsync();
            if (errors != null && errors.Any()) return BadRequest(new { Errors = errors });
            return Ok(results);
        }

        /// <summary>
        /// Get a single physical resource by its business code.
        /// </summary>
        [HttpGet("{id}")]
        public async Task<ActionResult<PhysicalResourceDto>> GetById([FromRoute] string id)
        {
            if (string.IsNullOrWhiteSpace(id)) return BadRequest(new { Errors = new[] { "Invalid id" } });

            var (result, errors) = await _service.GetByIdAsync(id);
            if (errors != null && errors.Any())
            {
                if (errors.Contains("Not found")) return NotFound(new { Errors = errors });
                return BadRequest(new { Errors = errors });
            }
            if (result == null) return NotFound();
            return Ok(result);
        }

        /// <summary>
        /// Create a new physical resource. Minimal creation uses generic capacity and Other type when not provided.
        /// </summary>
        [HttpPost]
        public async Task<ActionResult<PhysicalResourceDto>> Create([FromBody] PhysicalResourceCreateDto dto)
        {
            // Basic validation
            if (dto == null || string.IsNullOrWhiteSpace(dto.PhysicalResourceId))
                return BadRequest(new { Errors = new[] { "Invalid payload: PhysicalResourceId is required." } });

            // Delegate creation logic (type + capacity handling) to the application service
            var (created, errors) = await _service.CreateAsync(dto);

            if (errors != null && errors.Count > 0)
            {
                // If service reports conflicts or validation errors, forward them as BadRequest
                return BadRequest(new { Errors = errors });
            }

            if (created == null) return StatusCode(500, new { Errors = new[] { "Failed to create resource." } });

            return CreatedAtAction(nameof(GetById), new { id = created.PhysicalResourceId }, created);
        }

        /// <summary>
        /// Update an existing physical resource identified by its business code.
        /// The business identifier (PhysicalResourceCode) cannot be changed.
        /// </summary>
        [HttpPut("update/{id}")]
        public async Task<ActionResult<PhysicalResourceDto>> Update([FromRoute] string id, [FromBody] PhysicalResourceUpdateDto dto)
        {
            // Model binding will populate dto from the JSON body. If missing/null, return a clear error.
            if (dto == null) return BadRequest(new { Errors = new[] { "Invalid payload" } });

            // Nested OperationalCapacity is accepted by the DTO directly; no merging into removed top-level fields is required.

            // Fallback: if qualification ids didn't bind (different casing or client sent non-standard payload), attempt to read raw request body
            // Note: Only read the raw body if Qualifications is empty to avoid double-reading on normal requests.
            if ((dto.Qualifications == null || !dto.Qualifications.Any()) && Request.Body != null)
            {
                try
                {
                    // Rewind the body stream if possible (in tests the body can be seekable). Otherwise read using a buffered copy.
                    Request.Body.Position = 0;
                }
                catch { /* ignore - stream not seekable */ }

                try
                {
                    using var reader = new System.IO.StreamReader(Request.Body);
                    var body = await reader.ReadToEndAsync();
                    if (!string.IsNullOrWhiteSpace(body))
                    {
                        using var jdoc = System.Text.Json.JsonDocument.Parse(body);
                        var root = jdoc.RootElement;
                        foreach (var prop in root.EnumerateObject())
                        {
                            if (string.Equals(prop.Name, "qualifications", StringComparison.OrdinalIgnoreCase)
                                || string.Equals(prop.Name, "qualificationids", StringComparison.OrdinalIgnoreCase)
                                || string.Equals(prop.Name, "qualificationIds", StringComparison.OrdinalIgnoreCase)
                                || string.Equals(prop.Name, "qualificationsnames", StringComparison.OrdinalIgnoreCase)
                                || string.Equals(prop.Name, "qualificationnames", StringComparison.OrdinalIgnoreCase)
                                || string.Equals(prop.Name, "qualificationNames", StringComparison.OrdinalIgnoreCase))
                            {
                                if (prop.Value.ValueKind == System.Text.Json.JsonValueKind.Array)
                                {
                                    var list = new List<string>();
                                    foreach (var el in prop.Value.EnumerateArray())
                                    {
                                        if (el.ValueKind == System.Text.Json.JsonValueKind.String)
                                        {
                                            var s = el.GetString();
                                            if (!string.IsNullOrWhiteSpace(s)) list.Add(s);
                                        }
                                    }
                                    if (list.Any()) dto.Qualifications = list; // Update DTO still expects Qualifications; accept qualificationsNames here
                                }
                                break;
                            }
                        }
                    }
                }
                catch { }
            }

            var (updated, errors) = await _service.UpdateAsync(id, dto);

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
        public async Task<ActionResult<PhysicalResourceDto>> Deactivate([FromRoute] string id)
        {
            if (string.IsNullOrWhiteSpace(id)) return BadRequest(new { Errors = new[] { "Invalid id" } });

            var (result, errors) = await _service.DeactivateAsync(id);
            if (errors != null && errors.Any())
            {
                if (errors.Contains("Not found")) return NotFound(new { Errors = errors });
                return BadRequest(new { Errors = errors });
            }
            if (result == null) return StatusCode(500, new { Errors = new[] { "Failed to deactivate resource." } });
            return Ok(result);
        }

        /// <summary>
        /// Search a physical resource by its business id using query parameter `id`.
        /// Returns a single DTO or 404 if not found.
        /// </summary>
        [HttpGet("search")]
        public async Task<ActionResult<IEnumerable<PhysicalResourceDto>>> Search([FromQuery] string? code, [FromQuery] string? description, [FromQuery] string? type, [FromQuery] string? status)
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

            // Use the service to get fully populated DTOs, then filter DTOs in-memory (safe for expected dataset sizes)
            var (allDtos, svcErrors) = await _service.GetAllAsync();
            if (svcErrors != null && svcErrors.Any()) return BadRequest(new { Errors = svcErrors });

            var filtered = allDtos.Where(d =>
                (string.IsNullOrWhiteSpace(code) || string.Equals(d.PhysicalResourceId, code, System.StringComparison.OrdinalIgnoreCase))
                && (string.IsNullOrWhiteSpace(description) || (!string.IsNullOrWhiteSpace(d.Description) && d.Description.IndexOf(description, System.StringComparison.OrdinalIgnoreCase) >= 0))
                && (!parsedType.HasValue || string.Equals(d.PhysicalResourceType, parsedType.Value.ToString(), System.StringComparison.OrdinalIgnoreCase))
                && (!parsedStatus.HasValue || string.Equals(d.PhysicalResourceStatus, parsedStatus.Value.ToString(), System.StringComparison.OrdinalIgnoreCase))
            ).ToList();

            return Ok(filtered);
        }

        /// <summary>
        /// Get physical resources assigned to a specific dock id (database pk of dock).
        /// </summary>
        [HttpGet("assigned/dock/{dockName}")]
        public async Task<ActionResult<IEnumerable<PhysicalResourceDto>>> GetByAssignedDock([FromRoute] string dockName)
        {
            var (results, errors) = await _service.GetByAssignedDockAsync(dockName);
            if (errors != null && errors.Any()) return BadRequest(new { Errors = errors });
            return Ok(results);
        }

        /// <summary>
        /// Get physical resources assigned to a specific storage area id (database pk of storage area).
        /// </summary>
        [HttpGet("assigned/storage/{storageAreaId:long}")]
        public async Task<ActionResult<IEnumerable<PhysicalResourceDto>>> GetByAssignedStorageArea([FromRoute] long storageAreaId)
        {
            var (results, errors) = await _service.GetByAssignedStorageAreaAsync(storageAreaId);
            if (errors != null && errors.Any()) return BadRequest(new { Errors = errors });
            return Ok(results);
        }

        /// <summary>
        /// Activate a previously deactivated resource by its business code.
        /// </summary>
        [HttpPut("activate/{id}")]
        public async Task<ActionResult<PhysicalResourceDto>> Activate([FromRoute] string id)
        {
            if (string.IsNullOrWhiteSpace(id)) return BadRequest(new { Errors = new[] { "Invalid id" } });

            var (result, errors) = await _service.ActivateAsync(id);
            if (errors != null && errors.Any())
            {
                if (errors.Contains("Not found")) return NotFound(new { Errors = errors });
                return BadRequest(new { Errors = errors });
            }
            if (result == null) return StatusCode(500, new { Errors = new[] { "Failed to activate resource." } });
            return Ok(result);
        }

        /// <summary>
        /// Get supported physical resource types (enum values).
        /// </summary>
        [HttpGet("types")]
        public ActionResult<IEnumerable<string>> GetTypes()
        {
            var names = Enum.GetNames(typeof(PhysicalResourceType));
            return Ok(names);
        }

        /// <summary>
        /// Get cranes assigned to a specific dock name.
        /// </summary>
        [HttpGet("assigned/dock/{dockId}/cranes")]
        public async Task<ActionResult<IEnumerable<PhysicalResourceDto>>> GetCranesByAssignedDock([FromRoute] string dockId)
        {
            var (results, errors) = await _service.GetCranesByAssignedDockAsync(dockId);
            if (errors != null && errors.Any()) return BadRequest(new { Errors = errors });
            return Ok(results);
        }
    }
}
