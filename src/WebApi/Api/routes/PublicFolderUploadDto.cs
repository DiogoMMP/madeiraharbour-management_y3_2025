using Microsoft.AspNetCore.Http;

namespace Api.routes
{
    public class PublicFolderUploadDto
    {
        public IFormFile? file { get; set; }
    }
}

