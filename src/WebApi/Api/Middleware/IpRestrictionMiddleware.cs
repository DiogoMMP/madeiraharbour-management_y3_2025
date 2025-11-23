using System.Net;
using System.Net.Sockets;
using System.Text.Json;

namespace Api.Middleware;

public class IpRestrictionMiddleware
{
    private readonly RequestDelegate _next;
    private readonly ILogger<IpRestrictionMiddleware> _logger;
    private readonly IConfiguration _config;
    private readonly bool _enforce;

    public IpRestrictionMiddleware(
        RequestDelegate next,
        ILogger<IpRestrictionMiddleware> logger,
        IWebHostEnvironment env,
        IConfiguration config)
    {
        _next = next;
        _logger = logger;
        _config = config;

        // Aplica só em Dev e Staging (pedido do cliente via US)
        _enforce = env.IsDevelopment() || env.IsStaging();
    }

    public async Task Invoke(HttpContext context)
    {
        if (!_enforce)
        {
            await _next(context);
            return;
        }

        // US 3.5.2 → lista base (appsettings.Staging.json)
        var internalRanges = _config.GetSection("IpRestriction:AllowedRanges")
                                    .Get<string[]>() ?? Array.Empty<string>();

        // US 3.5.3 → lista externa (ficheiro editável /etc/app/allowedIps.json)
        string[] finalRanges = internalRanges;

        try
        {
            var external = _config.GetSection("IpRestrictionExternal:AllowedRanges")
                                  .Get<string[]>();

            if (external != null && external.Length > 0)
            {
                finalRanges = external;
                _logger.LogInformation("[IP] Loaded external IP allowlist (US 3.5.3)");
            }
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "[IP] Error loading external IP config. Using internal default list.");
        }

        // obter IP real
        IPAddress? remoteIp = context.Connection.RemoteIpAddress;

        if (context.Request.Headers.TryGetValue("X-Forwarded-For", out var forwarded))
        {
            var first = forwarded.ToString().Split(',')[0].Trim();
            if (IPAddress.TryParse(first, out var parsed))
                remoteIp = parsed;
        }

        if (remoteIp == null)
        {
            await Reject(context, "IP_UNKNOWN", "Unable to determine IP address.");
            return;
        }

        bool allowed = finalRanges.Any(r =>
        {
            try
            {
                return IpInRange(remoteIp, r);
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "[IP] Invalid CIDR entry: {Range}", r);
                return false;
            }
        });

        if (!allowed)
        {
            await Reject(context, "IP_RESTRICTED", $"Your IP {remoteIp} is not authorized.");
            return;
        }

        await _next(context);
    }

    private async Task Reject(HttpContext ctx, string code, string msg)
    {
        ctx.Response.StatusCode = StatusCodes.Status403Forbidden;
        ctx.Response.ContentType = "application/json";
        await ctx.Response.WriteAsync(JsonSerializer.Serialize(new { code, message = msg }));
    }

    private bool IpInRange(IPAddress ip, string cidr)
    {
        var parts = cidr.Split('/');
        if (parts.Length != 2)
            throw new FormatException($"Invalid CIDR format: {cidr}");

        if (!IPAddress.TryParse(parts[0], out var baseIp))
            throw new FormatException($"Invalid CIDR base IP: {parts[0]}");

        if (!int.TryParse(parts[1], out int prefix))
            throw new FormatException($"Invalid CIDR prefix: {parts[1]}");

        // If the range is IPv4
        if (baseIp.AddressFamily == AddressFamily.InterNetwork)
        {
            if (prefix < 0 || prefix > 32) throw new FormatException($"Invalid IPv4 prefix: {prefix}");

            // Ensure ip is IPv4 (try to map if IPv6 mapped)
            IPAddress ipToCheck = ip;
            if (ip.AddressFamily == AddressFamily.InterNetworkV6)
            {
                try { ipToCheck = ip.MapToIPv4(); }
                catch { /* leave as-is */ }
            }

            if (ipToCheck.AddressFamily != AddressFamily.InterNetwork) return false;

            var ipBytes = ipToCheck.GetAddressBytes(); // 4 bytes
            var baseBytes = baseIp.GetAddressBytes(); // 4 bytes

            int bytesToCheck = prefix / 8;
            int bitsToCheck = prefix % 8;

            for (int i = 0; i < bytesToCheck; i++)
            {
                if (ipBytes[i] != baseBytes[i]) return false;
            }

            if (bitsToCheck > 0)
            {
                int mask = (byte)(~(255 >> bitsToCheck));
                if ((ipBytes[bytesToCheck] & mask) != (baseBytes[bytesToCheck] & mask)) return false;
            }

            return true;
        }

        // Otherwise treat as IPv6
        if (baseIp.AddressFamily == AddressFamily.InterNetworkV6)
        {
            if (prefix < 0 || prefix > 128) throw new FormatException($"Invalid IPv6 prefix: {prefix}");

            // Ensure ip is IPv6 (map IPv4 into IPv6-mapped form if necessary)
            IPAddress ipToCheck = ip;
            if (ip.AddressFamily == AddressFamily.InterNetwork)
            {
                ipToCheck = ip.MapToIPv6();
            }

            if (ipToCheck.AddressFamily != AddressFamily.InterNetworkV6) return false;

            var ipBytes = ipToCheck.GetAddressBytes(); // 16 bytes
            var baseBytes = baseIp.GetAddressBytes(); // 16 bytes

            int bytesToCheck = prefix / 8;
            int bitsToCheck = prefix % 8;

            for (int i = 0; i < bytesToCheck; i++)
            {
                if (ipBytes[i] != baseBytes[i]) return false;
            }

            if (bitsToCheck > 0)
            {
                int mask = (byte)(~(255 >> bitsToCheck));
                if ((ipBytes[bytesToCheck] & mask) != (baseBytes[bytesToCheck] & mask)) return false;
            }

            return true;
        }

        // Unknown address family
        return false;
    }

}
