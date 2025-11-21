using DataModel.Repository;
using System.Security.Claims;

namespace Api.Middleware;

/// <summary>
/// Middleware that records 401/403 responses with basic request context into DB via AccessLogRepository.
/// </summary>
public class AccessLogMiddleware
{
    /// <summary>
    /// The next middleware in the pipeline.
    /// </summary>
    private readonly RequestDelegate _next;
    
    /// <summary>
    /// Logger for logging access log events.
    /// </summary>
    private readonly ILogger<AccessLogMiddleware> _logger;

    /// <summary>
    /// Initializes a new instance of the <see cref="AccessLogMiddleware"/> class.
    /// </summary>
    /// <param name="next">The next middleware in the pipeline.</param>
    /// <param name="logger">The logger for logging access log events.</param>
    public AccessLogMiddleware(RequestDelegate next, ILogger<AccessLogMiddleware> logger)
    {
        _next = next;
        _logger = logger;
    }

    /// <summary>
    /// Invokes the middleware to log 401/403 responses.
    /// </summary>
    /// <param name="context">The HTTP context.</param>
    /// <param name="repo">The access log repository.</param>   
    public async Task Invoke(HttpContext context, AccessLogRepository repo)
    {
        await _next(context);

        var status = context.Response.StatusCode;
        if (status == StatusCodes.Status401Unauthorized || status == StatusCodes.Status403Forbidden)
        {
            // If this is a 401 caused purely by anonymous browsing (no cookie/auth attempted), skip logging.
            // This prevents noisy logs when the frontend opens and no user is logged in.
            if (status == StatusCodes.Status401Unauthorized)
            {
                var hadCookie = context.Request.Cookies.TryGetValue("user-id", out var rawUserId) && !string.IsNullOrWhiteSpace(rawUserId);
                var hasAuthHeader = context.Request.Headers.ContainsKey("Authorization");
                var userAuthenticated = context.User?.Identity?.IsAuthenticated == true;

                if (!hadCookie && !hasAuthHeader && !userAuthenticated)
                {
                    // Nothing to trace - anonymous user simply accessed a public/unauthenticated endpoint which resulted in 401
                    _logger.LogDebug("Skipping access log for anonymous 401 on {Path}", context.Request.Path);
                    return;
                }
            }

            // Determine user name
            string? userName = null;
            var user = context.User;
            if (user?.Identity?.IsAuthenticated == true)
            {
                userName = user.Identity?.Name;
                if (string.IsNullOrWhiteSpace(userName))
                {
                    userName = user.Claims.FirstOrDefault(c => c.Type == ClaimTypes.NameIdentifier)?.Value
                               ?? user.Claims.FirstOrDefault(c => c.Type.EndsWith("/nameidentifier"))?.Value;
                }
            }
            if (string.IsNullOrWhiteSpace(userName))
            {
                // Fall back to raw cookie value if present so we can trace attempts
                if (context.Request.Cookies.TryGetValue("user-id", out var rawUserId) && !string.IsNullOrWhiteSpace(rawUserId))
                {
                    userName = $"cookie:{rawUserId}";
                }
                else
                {
                    userName = "Anonymous";
                }
            }

            // Collect roles (could be multiple)
            string? roleValue = null;
            if (user != null)
            {
                var roles = user.Claims
                    .Where(c => c.Type == ClaimTypes.Role || c.Type.EndsWith("/role") || c.Type.Equals("role", StringComparison.OrdinalIgnoreCase) || c.Type.Equals("roles", StringComparison.OrdinalIgnoreCase))
                    .Select(c => c.Value)
                    .Distinct()
                    .ToArray();
                roleValue = roles.Length > 0 ? string.Join(",", roles) : null;
            }
            roleValue ??= "None";

            // Determine remote IP (prefer proxy headers)
            var xff = context.Request.Headers["X-Forwarded-For"].ToString();
            var xrip = context.Request.Headers["X-Real-IP"].ToString();
            var ip = !string.IsNullOrWhiteSpace(xff)
                ? xff.Split(',')[0].Trim()
                : (!string.IsNullOrWhiteSpace(xrip)
                    ? xrip
                    : context.Connection.RemoteIpAddress?.ToString());

            var method = context.Request.Method;
            var path = context.Request.Path.ToString();

            try
            {
                await repo.AddAsync(new DataModel.Model.AccessLogModel
                {
                    Timestamp = DateTime.UtcNow,
                    UserName = userName,
                    Role = roleValue,
                    Method = method,
                    Path = path,
                    StatusCode = status,
                    RemoteIp = ip
                });
            }
            catch (Exception ex)
            {
                _logger.LogWarning(ex, "Failed to persist access log for {Method} {Path} {Status}", method, path, status);
            }

            _logger.LogInformation("Access log: {Status} {Method} {Path} user={User} role={Role} ip={Ip}",
                status, method, path, userName, roleValue, ip);
        }
    }
}