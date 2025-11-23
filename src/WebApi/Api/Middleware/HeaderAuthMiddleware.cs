using System.Security.Claims;

namespace Api.Middleware;

public class HeaderAuthMiddleware
{
    private readonly RequestDelegate _next;

    public HeaderAuthMiddleware(RequestDelegate next)
    {
        _next = next;
    }

    public async Task InvokeAsync(HttpContext context)
    {
        if (context.User?.Identity?.IsAuthenticated != true)
        {
            var userId = context.Request.Headers["X-User-Id"].ToString();
            var role = context.Request.Headers["X-User-Role"].ToString();

            if (!string.IsNullOrWhiteSpace(userId) && !string.IsNullOrWhiteSpace(role))
            {
                var claims = new List<Claim>
                {
                    new Claim(ClaimTypes.NameIdentifier, userId),
                    new Claim(ClaimTypes.Name, userId),
                    new Claim(ClaimTypes.Role, role)
                };
                context.User = new ClaimsPrincipal(new ClaimsIdentity(claims, "HeaderAuth"));
            }
        }

        await _next(context);
    }
}
