using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Authorization;
using Application.Services;
using DataModel.DTO;

namespace Api.routes;

[Route("api/[controller]")]
[ApiController]
[Authorize(Roles = "Admin, PortAuthority, LogisticsOperator")]
public class StorageAreaController : ControllerBase
{
    private readonly StorageAreaService _service;
    private readonly ILogger<StorageAreaController> _logger;

    public StorageAreaController(StorageAreaService service, ILogger<StorageAreaController> logger)
    {
        _service = service;
        _logger = logger;
    }

    [HttpGet]
    public async Task<ActionResult<IEnumerable<StorageAreaDto>>> GetAll()
    {
        var items = await _service.GetAll();
        return Ok(items);
    }

    [HttpGet("{storageId}")]
    public async Task<ActionResult<StorageAreaDto>> GetByStorageId([FromRoute] string storageId)
    {
        var item = await _service.GetByStorageId(storageId);
        if (item == null) return NotFound();
        return Ok(item);
    }

    [HttpGet("location/{location}")]
    public async Task<ActionResult<StorageAreaDto>> GetByLocation([FromRoute] string location)
    {
        var items = await _service.GetByLocation(location);
        var first = items.FirstOrDefault();
        if (first == null) return NotFound();
        return Ok(first);
    }

    [HttpPost]
    public async Task<ActionResult<StorageAreaDto>> Create([FromBody] StorageAreaCreateDto createDto)
    {
        _logger.LogDebug("Create called. ModelState.IsValid={IsValid}", ModelState.IsValid);
        if (!ModelState.IsValid)
        {
            foreach (var kv in ModelState)
            {
                foreach (var err in kv.Value.Errors)
                {
                    _logger.LogDebug("ModelState error for {Key}: {Error}", kv.Key, err.ErrorMessage);
                }
            }
        }

        _logger.LogDebug("Create payload: {@Payload}", createDto);

        // Map create DTO to the full DTO expected by the service, with an empty container list.
        var dto = new StorageAreaDto(
            createDto.StorageId,
            createDto.Ocuppancy,
            createDto.StorageType,
            createDto.Capacity,
            createDto.Location,
            createDto.Rows,
            createDto.Bays,
            createDto.Tiers,
            new List<string>()
        );

        var (isSuccess, created, errors) = await _service.Create(dto);
        if (!isSuccess)
        {
            _logger.LogWarning("Create failed: {Errors}", string.Join("; ", errors));
            Console.WriteLine("[StorageAreaController.Create] Service errors: " + string.Join("; ", errors));
            return BadRequest(new { Errors = errors });
        }

        if (created == null)
            return StatusCode(500, new { Errors = new List<string> { "Failed to create storage area." } });
        return CreatedAtAction(nameof(GetByStorageId), new { storageId = created.StorageId }, created);
    }

    [HttpPut("update/{storageId}")]
    public async Task<ActionResult<StorageAreaDto>> Update([FromRoute] string storageId,
        [FromBody] StorageAreaUpdateDto updateDto)
    {

        // Map update DTO to service DTO but deliberately omit distances and containers.
        var dto = new StorageAreaDto(
            updateDto.StorageId,
            updateDto.Ocuppancy,
            updateDto.StorageType,
            updateDto.Capacity,
            updateDto.Location,
            updateDto.Rows,
            updateDto.Bays,
            updateDto.Tiers,
            new List<string>()
        );

        var errors = new List<string>();
        var ok = await _service.Update(storageId, dto, errors);
        if (!ok)
        {
            if (errors.Contains("Storage area not found.")) return NotFound(new { Errors = errors });
            return BadRequest(new { Errors = errors });
        }

        var idToFetch = !string.IsNullOrWhiteSpace(dto.StorageId) ? dto.StorageId : storageId;
        var updated = await _service.GetByStorageId(idToFetch);
        return Ok(updated);
    }

    [HttpPut("distance/add/{storageId}/{dockName}")]
    public async Task<ActionResult<StorageAreaDto>> SetDistance([FromRoute] string storageId,
        [FromRoute] string dockName, [FromBody] DistanceDto dto)
    {

        var (isSuccess, errors) = await _service.SetDockDistance(storageId, dockName, dto.Meters);
        if (!isSuccess)
        {
            if (errors.Contains("Storage area not found.")) return NotFound(new { Errors = errors });
            return BadRequest(new { Errors = errors });
        }

        // Return the updated resource
        var updated = await _service.GetByStorageId(storageId);
        return Ok(updated);
    }

    [HttpPut("distance/remove/{storageId}/{dockName}")]
    public async Task<ActionResult<StorageAreaDto>> RemoveDistance([FromRoute] string storageId,
        [FromRoute] string dockName)
    {
        var (isSuccess, errors) = await _service.RemoveDockDistance(storageId, dockName);
        if (!isSuccess)
        {
            if (errors.Contains("Storage area not found.")) return NotFound(new { Errors = errors });
            return BadRequest(new { Errors = errors });
        }

        var updated = await _service.GetByStorageId(storageId);
        return Ok(updated);
    }

    [HttpPut("container/add/{storageId}/{containerId}")]
    public async Task<ActionResult<StorageAreaDto>> AddContainer([FromRoute] string storageId,
        [FromRoute] string containerId)
    {
        var (isSuccess, errors) = await _service.AddContainer(storageId, containerId);
        if (!isSuccess)
        {
            if (errors.Contains("Storage area not found.")) return NotFound(new { Errors = errors });
            return BadRequest(new { Errors = errors });
        }

        var updated = await _service.GetByStorageId(storageId);
        return Ok(updated);
    }

    [HttpPut("container/remove/{storageId}/{containerId}")]
    public async Task<ActionResult<StorageAreaDto>> RemoveContainer([FromRoute] string storageId,
        [FromRoute] string containerId)
    {
        var (isSuccess, errors) = await _service.RemoveContainer(storageId, containerId);
        if (!isSuccess)
        {
            if (errors.Contains("Storage area not found.")) return NotFound(new { Errors = errors });
            return BadRequest(new { Errors = errors });
        }

        var updated = await _service.GetByStorageId(storageId);
        return Ok(updated);
    }
}
