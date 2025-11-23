using System.Diagnostics;
using System.Security.Claims;
using System.Text.Json;
using Application.Services;
using Microsoft.Extensions.Options;

namespace Api.Middleware;

public class AuditLogMiddleware
{
    private readonly RequestDelegate _next;
    private readonly PublicFolderOptions _options;
    private readonly ILogger<AuditLogMiddleware> _logger;

    public AuditLogMiddleware(RequestDelegate next, IOptions<PublicFolderOptions> options, ILogger<AuditLogMiddleware> logger)
    {
        _next = next;
        _options = options.Value;
        _logger = logger;
    }

    public async Task InvokeAsync(HttpContext context)
    {
        var sw = Stopwatch.StartNew();
        await _next(context);
        sw.Stop();

        if (!context.Request.Path.StartsWithSegments("/public-folder", StringComparison.OrdinalIgnoreCase))
        {
            return;
        }

        var entry = new AuditEntry
        {
            Timestamp = DateTime.UtcNow,
            Method = context.Request.Method,
            OriginalUrl = context.Request.Path + context.Request.QueryString,
            UserId = context.User?.FindFirstValue(ClaimTypes.NameIdentifier),
            Role = string.Join(',', context.User?.FindAll(ClaimTypes.Role).Select(c => c.Value) ?? Array.Empty<string>()),
            File = context.Request.RouteValues.TryGetValue("file", out var fileObj) ? fileObj?.ToString() : null,
            Status = context.Response.StatusCode,
            DurationMs = Math.Round(sw.Elapsed.TotalMilliseconds, 2)
        };

        try
        {
            var directory = Path.GetDirectoryName(_options.AuditLogPath);
            if (!string.IsNullOrWhiteSpace(directory))
            {
                Directory.CreateDirectory(directory);
            }
            await File.AppendAllTextAsync(_options.AuditLogPath, JsonSerializer.Serialize(entry) + Environment.NewLine);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Failed to write public folder audit entry");
        }
    }

    private sealed record AuditEntry
    {
        public DateTime Timestamp { get; init; }
        public string? Method { get; init; }
        public string? OriginalUrl { get; init; }
        public string? UserId { get; init; }
        public string? Role { get; init; }
        public string? File { get; init; }
        public int Status { get; init; }
        public double DurationMs { get; init; }
    }
}

