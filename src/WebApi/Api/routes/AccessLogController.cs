using Application.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Api.routes;

[Route("api/[controller]")]
[ApiController]
[Authorize(Roles = "Admin")] 
public class AccessLogController : ControllerBase
{
    private readonly AccessLogService _service;

    public AccessLogController(AccessLogService service)
    {
        _service = service;
    }

    [HttpGet]
    public async Task<ActionResult<object>> Get([FromQuery] int page = 1, [FromQuery] int pageSize = 50)
    {
        var total = await _service.CountAsync();
        var items = await _service.GetPagedAsync(page, pageSize);

        return Ok(new
        {
            Total = total,
            Page = page,
            PageSize = pageSize,
            Items = items
        });
    }
}