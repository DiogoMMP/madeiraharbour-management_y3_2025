using System.Net;
using System.Net.Sockets;
using System.Text.Json;

namespace Api.Middleware;

public class IpRestrictionMiddleware
{
    private readonly RequestDelegate _next;
    private readonly ILogger<IpRestrictionMiddleware> _logger;
    private readonly IList<string> _allowedRanges;
    private readonly bool _enforce;

    public IpRestrictionMiddleware(RequestDelegate next, ILogger<IpRestrictionMiddleware> logger, IWebHostEnvironment env, IConfiguration config)
    {
        _next = next;
        _logger = logger;

        // Only enforce for Development and Staging environments per the US acceptance criteria
        _enforce = env.IsDevelopment() || env.IsStaging();

        // Load allowed ranges from configuration (e.g. "IpRestriction:AllowedRanges" as an array or CSV), fall back to a sensible default
        var configured = config.GetSection("IpRestriction:AllowedRanges").Get<string[]>();
        if (configured != null && configured.Length > 0)
        {
            _allowedRanges = configured.ToList();
        }
        else
        {
            _allowedRanges = new List<string>
            {
                "10.8.235.252/30"
            };
        }
    }

    public async Task Invoke(HttpContext context)
    {
        if (!_enforce)
        {
            await _next(context);
            return;
        }

        // Try to get the remote IP, including support for X-Forwarded-For (when behind a proxy)
        IPAddress? remoteIp = context.Connection.RemoteIpAddress;
        if (remoteIp == null)
        {
            if (context.Request.Headers.TryGetValue("X-Forwarded-For", out var values))
            {
                var first = values.ToString().Split(',').Select(s => s.Trim()).FirstOrDefault() ?? string.Empty;
                if (!string.IsNullOrEmpty(first) && IPAddress.TryParse(first, out var parsed))
                    remoteIp = parsed;
            }
        }

        // If still null, deny access and log with a structured JSON response
        if (remoteIp == null)
        {
            _logger.LogWarning("Denied request with unknown client IP to {Path}", context.Request.Path);
            context.Response.StatusCode = StatusCodes.Status403Forbidden;
            context.Response.ContentType = "application/json; charset=utf-8";

            var payload = new
            {
                code = "IP_UNKNOWN",
                message = "Access denied: could not determine client IP. Ensure you're connected to the DEI VPN or contact the system administrator."
            };

            await context.Response.WriteAsync(JsonSerializer.Serialize(payload));
            return;
        }

        bool allowed = _allowedRanges.Any(range =>
        {
            try
            {
                return IpInRange(remoteIp, range);
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error checking IP range {Range}", range);
                return false;
            }
        });

        if (!allowed)
        {
            _logger.LogWarning("Access denied for IP {RemoteIp} to {Path}. Not in allowed ranges.", remoteIp, context.Request.Path);
            context.Response.StatusCode = StatusCodes.Status403Forbidden;
            context.Response.ContentType = "application/json; charset=utf-8";

            var payload = new
            {
                code = "IP_RESTRICTED",
                message = $"Access denied: your IP ({remoteIp}) is not authorized to access this application. Connect to the DEI VPN or contact the system administrator.",
                ip = remoteIp?.ToString() ?? string.Empty
            };

            await context.Response.WriteAsync(JsonSerializer.Serialize(payload));
            return;
        }

        await _next(context);
    }

    private bool IpInRange(IPAddress? ip, string cidr)
    {
        if (ip == null) return false;
        if (string.IsNullOrWhiteSpace(cidr)) return false;

        var parts = cidr.Split('/');
        if (parts.Length != 2) throw new FormatException($"Invalid CIDR format: {cidr}");

        if (!IPAddress.TryParse(parts[0], out var baseIp))
            throw new FormatException($"Invalid base IP in CIDR: {cidr}");

        if (!int.TryParse(parts[1], out var prefix))
            throw new FormatException($"Invalid prefix in CIDR: {cidr}");

        // Normalize IPv4-mapped IPv6 addresses
        if (ip.AddressFamily == AddressFamily.InterNetworkV6 && baseIp.AddressFamily == AddressFamily.InterNetwork)
        {
            ip = ip.MapToIPv4();
        }
        else if (ip.AddressFamily == AddressFamily.InterNetwork && baseIp.AddressFamily == AddressFamily.InterNetworkV6)
        {
            baseIp = baseIp.MapToIPv4();
        }

        var ipBytes = ip.GetAddressBytes();
        var baseBytes = baseIp.GetAddressBytes();

        // If lengths differ (unlikely now), try mapping both to IPv4
        if (ipBytes.Length != baseBytes.Length)
        {
            ip = ip.MapToIPv4();
            baseIp = baseIp.MapToIPv4();
            ipBytes = ip.GetAddressBytes();
            baseBytes = baseIp.GetAddressBytes();
        }

        int byteCount = prefix / 8;
        int bitRemainder = prefix % 8;

        // Full-byte comparison
        for (int i = 0; i < byteCount; i++)
        {
            if (ipBytes[i] != baseBytes[i])
                return false;
        }

        if (bitRemainder > 0)
        {
            int mask = (byte)(~(255 >> bitRemainder));
            if ((ipBytes[byteCount] & mask) != (baseBytes[byteCount] & mask))
                return false;
        }

        return true;
    }
}

// To enable in Program.cs (example):
// app.UseMiddleware<Api.Middleware.IpRestrictionMiddleware>();
