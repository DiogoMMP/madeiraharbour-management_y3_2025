using System.Security.Claims;
using System.Text.Encodings.Web;
using System.Threading.Tasks;
using Microsoft.AspNetCore.Authentication;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;
using Application.Services;
using DataModel.DTO;
using Microsoft.AspNetCore.Http; // added for StatusCodes

namespace Api.Security
{
    /// <summary>
    /// Very simple authentication handler that reads a "user-id" cookie, validates it via AuthService.MeAsync,
    /// and creates a ClaimsPrincipal with role claim. This allows using [Authorize] and Roles without JWT.
    /// </summary>
    public class CookieUserAuthenticationHandler : AuthenticationHandler<AuthenticationSchemeOptions>
    {
        public const string SchemeName = "CookieUser";
        private readonly AuthService _authService;

        public CookieUserAuthenticationHandler(
            IOptionsMonitor<AuthenticationSchemeOptions> options,
            ILoggerFactory logger,
            UrlEncoder encoder,
            AuthService authService) : base(options, logger, encoder)
        {
            _authService = authService;
        }

        protected override async Task<AuthenticateResult> HandleAuthenticateAsync()
        {
            if (!Request.Cookies.TryGetValue("user-id", out var userId) || string.IsNullOrWhiteSpace(userId))
            {
                return AuthenticateResult.NoResult();
            }

            var result = await _authService.MeAsync(userId);
            if (result.Status != AuthResultStatus.Ok || result.Payload == null)
            {
                return AuthenticateResult.Fail("Invalid user session");
            }

            var u = result.Payload;
            var claims = new[]
            {
                new Claim(ClaimTypes.NameIdentifier, u.Id),
                new Claim(ClaimTypes.Name, u.Name ?? u.Id),
                new Claim(ClaimTypes.Role, u.Role ?? "Guest")
            };

            var identity = new ClaimsIdentity(claims, SchemeName);
            var principal = new ClaimsPrincipal(identity);
            var ticket = new AuthenticationTicket(principal, SchemeName);

            return AuthenticateResult.Success(ticket);
        }

        // Override challenge to return 401 JSON instead of doing a redirect (common for cookie schemes)
        protected override async Task HandleChallengeAsync(AuthenticationProperties properties)
        {
            Response.StatusCode = StatusCodes.Status401Unauthorized;
            Response.ContentType = "application/json";
            // Minimal JSON payload for clients to interpret
            await Response.WriteAsync("{\"status\":401,\"error\":\"Unauthorized\"}");
        }

        // Override forbid to return 403 JSON instead of redirect
        protected override async Task HandleForbiddenAsync(AuthenticationProperties properties)
        {
            Response.StatusCode = StatusCodes.Status403Forbidden;
            Response.ContentType = "application/json";
            await Response.WriteAsync("{\"status\":403,\"error\":\"Forbidden\"}");
        }
    }
}
