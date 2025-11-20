using System.IdentityModel.Tokens.Jwt;
using Microsoft.AspNetCore.Mvc;
using Application.Services;
using DataModel.DTO;
using Google.Apis.Auth;
using Microsoft.AspNetCore.Authorization;
using System.Net.Http;
using System.Text;
using System.Text.Json;
using Microsoft.IdentityModel.Tokens;

namespace Api.routes;

/// <summary>
/// Controller for authentication-related endpoints.
/// </summary>
[Route("api/[controller]")]
[ApiController]
public class AuthController : ControllerBase
{

    /// <summary>
    /// The authentication service.
    /// </summary>
    private readonly AuthService _authService;

    /// <summary>
    /// The application configuration.
    /// </summary>
    private readonly IConfiguration _configuration;

    private readonly IHostEnvironment? _env;

    private bool IsDev => _env?.IsDevelopment() ?? false;

    /// <summary>
    /// Initializes a new instance of the <see cref="AuthController"/> class.
    /// </summary>
    public AuthController(AuthService authService, IConfiguration configuration, IHostEnvironment? env = null)
    {
        _authService = authService;
        _configuration = configuration;
        _env = env;
    }

    /// <summary>
    /// Sign in using a Google ID token (credential). The frontend posts { credential }.
    /// The method validates the token, extracts user info and attempts to map to an existing staff
    /// member (by email). If found, returns the staff id and name, otherwise returns a minimal
    /// guest user object (no persistence). A cookie named "user-id" is set to allow subsequent
    /// GET /api/me calls to return the current user.
    /// </summary>
    [AllowAnonymous]
    [HttpPost("google")]
    public async Task<IActionResult> SignInWithGoogle([FromBody] GoogleSignInRequestDto? request)
    {
        if (request == null || string.IsNullOrWhiteSpace(request.Credential))
            return BadRequest(new { Errors = new[] { "Missing credential" } });

        try
        {
            var payload = await ValidateGooglePayloadAsync(request.Credential);

            var servicePayload = new GooglePayloadDto
            {
                Email = payload.Email ?? string.Empty,
                Name = payload.Name ?? payload.Email ?? string.Empty,
                Subject = payload.Subject ?? string.Empty,
                EmailVerified = payload.EmailVerified,
                Locale = payload.Locale
            };

            var result = await _authService.SignInWithGoogleAsync(servicePayload);
            if (result.Status == AuthResultStatus.Ok && result.Payload != null)
            {
                // set cookie if provided
                if (!string.IsNullOrWhiteSpace(result.UserIdCookie))
                {
                    var expirationDays = _configuration.GetValue<double>("Auth:CookieExpirationDays", 7);
                    var isHttps = Request.IsHttps;
                    var cookieOptions = new CookieOptions
                    {
                        HttpOnly = true,
                        Secure = (isHttps && !IsDev), // require Secure only outside local development
                        SameSite = IsDev
                            ? SameSiteMode.Lax
                            : SameSiteMode.None, // Lax for local dev, None for cross-site in prod
                        Expires = DateTimeOffset.UtcNow.AddDays(expirationDays),
                        Path = "/"
                    };
                    var cookieDomain = _configuration["Auth:CookieDomain"];
                    if (!string.IsNullOrWhiteSpace(cookieDomain))
                    {
                        cookieOptions.Domain = cookieDomain; // e.g., yourdomain.com
                    }

                    // Note: do NOT set Domain = "localhost" explicitly. Browsers may reject cookies with Domain=localhost.
                    Response.Cookies.Append("user-id", result.UserIdCookie, cookieOptions);
                }

                var u = result.Payload;
                return Ok(new UserResponseDto(u.Id, u.Name, u.Role, u.Locale) { IsActive = u.IsActive });
            }

            return result.Status switch
            {
                AuthResultStatus.Unauthorized => Unauthorized(result.Extra),
                AuthResultStatus.NotFound => NotFound(result.Extra),
                AuthResultStatus.Conflict => Conflict(result.Extra),
                AuthResultStatus.BadRequest => BadRequest(result.Extra),
                _ => BadRequest(new { Errors = new[] { "Unknown error" } })
            };
        }
        catch (InvalidJwtException)
        {
            return Unauthorized(new { Errors = new[] { "AUTH.INVALID_GOOGLE_CREDENTIAL" } });
        }
        catch (Exception ex)
        {
            return BadRequest(new { Errors = new[] { ex.Message } });
        }
    }

    /// <summary>
    /// Returns the currently signed-in user if a valid session cookie is present.
    /// The frontend calls GET /api/me to load the current user on page load.
    /// </summary>
    [AllowAnonymous]
    [HttpGet("/api/me")]
    public async Task<IActionResult> Me()
    {
        if (!Request.Cookies.TryGetValue("user-id", out var userId) || string.IsNullOrWhiteSpace(userId))
        {
            return Unauthorized();
        }

        var result = await _authService.MeAsync(userId);
        if (result.Status == AuthResultStatus.Ok && result.Payload != null)
        {
            var u = result.Payload;
            return Ok(new UserResponseDto(u.Id, u.Name, u.Role, u.Locale) { IsActive = u.IsActive });
        }

        return Unauthorized();
    }

    /// <summary>
    /// Logs out the current user by clearing the session cookie.
    /// </summary>
    [AllowAnonymous]
    [HttpPost("logout")]
    public IActionResult Logout()
    {
        var result = _authService.Logout();
        if (result.DeleteUserIdCookie)
        {
            try
            {
                var delOptions = new CookieOptions
                {
                    Path = "/",
                    Expires = DateTimeOffset.UtcNow.AddDays(-1),
                    Secure = !IsDev,
                    SameSite = IsDev ? SameSiteMode.Lax : SameSiteMode.None
                };
                var cookieDomain = _configuration["Auth:CookieDomain"];
                if (!string.IsNullOrWhiteSpace(cookieDomain))
                {
                    delOptions.Domain = cookieDomain;
                }

                Response.Cookies.Delete("user-id", delOptions);
            }
            catch
            {
                // ignored
            }
        }

        return Ok(new { Message = "Logged out" });
    }

    /// <summary key=".">
    /// Admin-only: link an external identity to an existing user. Protected by X-Admin-Key header matching configuration.
    /// Usage: set configuration key "AdminApiKey" and send header X-Admin-Key:
    /// </summary>
    [Authorize(Roles = "Admin")]
    [HttpPost("admin/link-external")]
    public async Task<IActionResult> LinkExternal([FromBody] LinkExternalRequestDto? req)
    {
        if (req == null || string.IsNullOrWhiteSpace(req.UserId) || string.IsNullOrWhiteSpace(req.Provider) ||
            string.IsNullOrWhiteSpace(req.ProviderId))
            return BadRequest(new { Errors = new[] { "Missing required fields: UserId, Provider, ProviderId" } });

        var configuredKey = _configuration["AdminApiKey"];
        if (string.IsNullOrWhiteSpace(configuredKey))
            return StatusCode(500, new { Message = "AdminApiKey not configured on server" });

        if (!Request.Headers.TryGetValue("X-Admin-Key", out var providedKey) || providedKey != configuredKey)
            return Unauthorized(new { Message = "Invalid admin key" });

        var dto = new LinkExternalRequestDto
            { UserId = req.UserId, Provider = req.Provider, ProviderId = req.ProviderId };
        var result = await _authService.LinkExternalAsync(dto);
        return result.Status switch
        {
            AuthResultStatus.Ok => Ok(result.Extra),
            AuthResultStatus.BadRequest => StatusCode(500, result.Extra),
            AuthResultStatus.NotFound => NotFound(result.Extra),
            AuthResultStatus.Conflict => Conflict(result.Extra),
            _ => BadRequest(result.Extra)
        };
    }

    /// <summary>
    /// Validates the Google ID token and returns the payload.
    /// </summary>
    /// <param name="credential">The Google ID token.</param>
    protected virtual Task<GoogleJsonWebSignature.Payload> ValidateGooglePayloadAsync(string credential)
    {
        var settings = new GoogleJsonWebSignature.ValidationSettings();
        var clientId = _configuration["Google:ClientId"];
        if (!string.IsNullOrWhiteSpace(clientId))
            settings.Audience = new[] { clientId };
        return GoogleJsonWebSignature.ValidateAsync(credential, settings);
    }

    /// <summary>
    /// Returns the authenticated user's information and roles.
    /// This endpoint is useful for debugging and verifying the current user's claims.
    /// </summary>
    [Authorize]
    [HttpGet("whoami")]
    public IActionResult WhoAmI()
    {
        var name = User.Identity?.Name ??
                   User.Claims.FirstOrDefault(c => c.Type == System.Security.Claims.ClaimTypes.NameIdentifier)?.Value;
        var roles = User.Claims
            .Where(c => c.Type == System.Security.Claims.ClaimTypes.Role || c.Type.EndsWith("/role") ||
                        c.Type.Equals("role", StringComparison.OrdinalIgnoreCase) ||
                        c.Type.Equals("roles", StringComparison.OrdinalIgnoreCase))
            .Select(c => c.Value)
            .ToArray();
        return Ok(new { name, roles });
    }

    [Authorize]
    [HttpGet("check-role/{role}")]
    public IActionResult CheckRole([FromRoute] string role)
    {
        if (string.IsNullOrWhiteSpace(role)) return BadRequest();
        // Normalize role name
        var hasRole = User.IsInRole(role) || User.Claims.Any(c =>
            (c.Type == System.Security.Claims.ClaimTypes.Role || c.Type.EndsWith("/role") ||
             c.Type.Equals("role", StringComparison.OrdinalIgnoreCase) ||
             c.Type.Equals("roles", StringComparison.OrdinalIgnoreCase))
            && string.Equals(c.Value, role, StringComparison.OrdinalIgnoreCase));
        if (hasRole) return Ok();
        return Forbid();
    }

    [AllowAnonymous]
    [HttpPost("dev/login-as")]
    public async Task<IActionResult> DevLoginAs([FromBody] string userKey)
    {
        if (!IsDev) return NotFound();
        if (string.IsNullOrWhiteSpace(userKey)) return BadRequest(new { Message = "Missing userKey" });

        var result = await _authService.MeAsync(userKey);
        if (result.Status != AuthResultStatus.Ok || result.Payload == null)
            return NotFound(new { Message = "User not found" });

        var u = result.Payload;
        var cookieOptions = new CookieOptions
        {
            HttpOnly = true,
            Secure = (Request.IsHttps && !IsDev),
            SameSite = IsDev ? SameSiteMode.Lax : SameSiteMode.None,
            Expires = DateTimeOffset.UtcNow.AddDays(7),
            Path = "/"
        };
        var cookieDomain = _configuration["Auth:CookieDomain"];
        if (!string.IsNullOrWhiteSpace(cookieDomain))
            cookieOptions.Domain = cookieDomain;

        Response.Cookies.Append("user-id", u.Id, cookieOptions);
        return Ok(new UserResponseDto(u.Id, u.Name, u.Role, u.Locale) { IsActive = u.IsActive });
    }

    /// <summary>
    /// Activates a user account using a token sent via email and redirects to frontend homepage.
    /// GET /api/auth/activate?token=...&redirect=...
    /// </summary>
    [HttpGet("activate")]
    [AllowAnonymous]
    public async Task<IActionResult> ActivateUser([FromQuery] string token, [FromQuery] string? redirect)
    {
        if (string.IsNullOrWhiteSpace(token))
            return BadRequest(new { Message = "Missing activation token" });

        // 1) Validate JWT token
        var secret = _configuration?["ActivationToken:Secret"] ?? _configuration?["Jwt:Secret"];
        if (string.IsNullOrWhiteSpace(secret))
            return StatusCode(500, new { Message = "Server configuration error" });

        var tokenHandler = new JwtSecurityTokenHandler();
        var key = Encoding.UTF8.GetBytes(secret);
        var frontendBase = _configuration?["Frontend:BaseUrl"] ?? "http://localhost:4200";

        try
        {
            var principal = tokenHandler.ValidateToken(token, new TokenValidationParameters
            {
                ValidateIssuerSigningKey = true,
                IssuerSigningKey = new SymmetricSecurityKey(key),
                ValidateIssuer = false,
                ValidateAudience = false,
                ClockSkew = TimeSpan.Zero // expira exatamente após 1 minuto
            }, out var validatedToken);

            var userIdClaim = principal.FindFirst("userId")?.Value;
            if (string.IsNullOrWhiteSpace(userIdClaim))
                return Unauthorized(new { Message = "Invalid token: missing userId" });

            // 2) Activate user via AuthService
            var activationResult = await _authService.ActivateUserByIdAsync(userIdClaim);
            if (activationResult.Status != AuthResultStatus.Ok)
            {
                return Redirect(
                    $"{frontendBase}/activation?status=failed&message={Uri.EscapeDataString("Falha ao ativar conta. Por favor, contacte o administrador.")}");
            }

            // 3) Set cookie (opcional, mas útil para já ficar autenticado)
            if (_configuration != null)
            {
                var expirationDays = _configuration.GetValue<double>("Auth:CookieExpirationDays", 7);
                var cookieOptions = new CookieOptions
                {
                    HttpOnly = true,
                    Secure = (Request.IsHttps && !IsDev),
                    SameSite = IsDev ? SameSiteMode.Lax : SameSiteMode.None,
                    Expires = DateTimeOffset.UtcNow.AddDays(expirationDays),
                    Path = "/"
                };
                var cookieDomain = _configuration["Auth:CookieDomain"];
                if (!string.IsNullOrWhiteSpace(cookieDomain))
                    cookieOptions.Domain = cookieDomain;

                Response.Cookies.Append("user-id", userIdClaim, cookieOptions);
            }

            // 4) Extract message from activation result if available
            var message = "Conta ativada com sucesso!";
            try
            {
                if (activationResult.Extra != null)
                {
                    var extraDict = activationResult.Extra as System.Collections.Generic.IDictionary<string, object>;
                    if (extraDict != null && extraDict.ContainsKey("Message"))
                    {
                        message = extraDict["Message"]?.ToString() ?? message;
                    }
                }


                // 5) Redirect to activation success page
                return Redirect($"{frontendBase}/activation?status=success&message={Uri.EscapeDataString(message)}");
            }
            catch (SecurityTokenExpiredException)
            {
                return Redirect(
                    $"{frontendBase}/activation?status=expired&message={Uri.EscapeDataString("O link de ativação expirou. Por favor, tente fazer login novamente para receber um novo link.")}");
            }
        }
        catch (Exception)
        {
            return Redirect(
                $"{frontendBase}/activation?status=failed&message={Uri.EscapeDataString("Erro ao ativar conta. Por favor, contacte o administrador.")}");
        }
    }
}