using Application.Services;
using DataModel.DTO;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Api.routes;

internal static class PublicFolderAuthorization
{
    public const string AuthenticatedRoles = "Admin,PortAuthority,ShippingAgentRepresentative,LogisticsOperator";
    public const string AdminRole = "Admin";
}

[ApiController]
[Route("api/public-folder")]
[Authorize(Roles = PublicFolderAuthorization.AuthenticatedRoles)]
public class PublicFolderController : ControllerBase
{
    private readonly PublicFolderService _service;

    public PublicFolderController(PublicFolderService service)
    {
        _service = service;
    }

    [HttpGet("files")]
    public async Task<IActionResult> ListFiles()
    {
        var files = await _service.ListFilesAsync();
        return Ok(files);
    }

    [HttpGet("file/{file}")]
    public async Task<IActionResult> DownloadFile(string file)
    {
        var fileStream = await _service.GetFileStreamAsync(file);
        return PhysicalFile(fileStream.Path, "application/octet-stream", fileStream.Name);
    }

    [HttpPost("upload")]
    [Authorize(Roles = PublicFolderAuthorization.AdminRole)]
    [RequestSizeLimit(20_000_000)]
    public async Task<IActionResult> Upload([FromForm] PublicFolderUploadDto dto)
    {
        var file = dto.File;
        if (file == null)
        {
            return BadRequest("Missing file");
        }

        await using var stream = file.OpenReadStream();
        var saved = await _service.SaveFileAsync(stream, file.FileName);
        return CreatedAtAction(nameof(DownloadFile), new { file = saved.Name }, new { saved = saved.Name });
    }

    [HttpDelete("{file}")]
    [Authorize(Roles = PublicFolderAuthorization.AdminRole)]
    public async Task<IActionResult> Delete(string file)
    {
        await _service.DeleteFileAsync(file);
        return Ok(new { deleted = file });
    }
}
