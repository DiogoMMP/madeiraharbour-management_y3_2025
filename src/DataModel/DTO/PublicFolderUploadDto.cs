using Microsoft.AspNetCore.Http;

namespace DataModel.DTO;

public class PublicFolderUploadDto
{
    public IFormFile? File { get; set; }
}
