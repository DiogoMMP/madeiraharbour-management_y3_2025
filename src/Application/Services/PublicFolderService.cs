using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;

namespace Application.Services;

public class PublicFolderService
{
    private readonly ILogger<PublicFolderService> _logger;
    private readonly PublicFolderOptions _options;

    public PublicFolderService(ILogger<PublicFolderService> logger, IOptions<PublicFolderOptions> options)
    {
        _logger = logger;
        _options = options.Value;
        Directory.CreateDirectory(_options.RootPath);
        Directory.CreateDirectory(_options.TempPath);
    }

    private string ResolveSafePath(string fileName)
    {
        var safeName = Path.GetFileName(fileName);
        return Path.Combine(_options.RootPath, safeName);
    }

    public Task<IReadOnlyCollection<PublicFileDto>> ListFilesAsync()
    {
        var dir = new DirectoryInfo(_options.RootPath);
        if (!dir.Exists)
        {
            _logger.LogWarning("Public folder not found at {Path}", _options.RootPath);
            return Task.FromResult((IReadOnlyCollection<PublicFileDto>)Array.Empty<PublicFileDto>());
        }

        var result = dir.GetFiles().Select(file => new PublicFileDto
        {
            Name = file.Name,
            Size = file.Length,
            CreatedAt = file.CreationTimeUtc,
            ModifiedAt = file.LastWriteTimeUtc
        }).ToArray();

        return Task.FromResult((IReadOnlyCollection<PublicFileDto>)result);
    }

    public Task<PublicFileStream> GetFileStreamAsync(string fileName)
    {
        var path = ResolveSafePath(fileName);
        if (!File.Exists(path))
        {
            throw new FileNotFoundException("File not found", fileName);
        }
        return Task.FromResult(new PublicFileStream(path, Path.GetFileName(path)));
    }

    public async Task<PublicFileDto> SaveFileAsync(Stream sourceStream, string originalName)
    {
        if (string.IsNullOrWhiteSpace(originalName))
        {
            throw new ArgumentException("Invalid original name", nameof(originalName));
        }

        var destination = ResolveSafePath(originalName);
        await using var fs = new FileStream(destination, FileMode.Create, FileAccess.Write, FileShare.None);
        await sourceStream.CopyToAsync(fs);

        var info = new FileInfo(destination);
        return new PublicFileDto
        {
            Name = info.Name,
            Size = info.Length,
            CreatedAt = info.CreationTimeUtc,
            ModifiedAt = info.LastWriteTimeUtc
        };
    }

    public Task DeleteFileAsync(string fileName)
    {
        var path = ResolveSafePath(fileName);
        if (!File.Exists(path))
        {
            throw new FileNotFoundException("File not found", fileName);
        }
        File.Delete(path);
        return Task.CompletedTask;
    }
}

public record PublicFileDto
{
    public string Name { get; init; } = string.Empty;
    public long Size { get; init; }
    public DateTime CreatedAt { get; init; }
    public DateTime ModifiedAt { get; init; }
}

public record PublicFileStream(string Path, string Name);
