// filepath: src/WebApi/Api/routes/AuthController.cs
using Microsoft.AspNetCore.Mvc;
using Application.Services;
using DataModel.DTO; // added
using Google.Apis.Auth;

namespace Api.routes
{
    [Route("api/[controller]")]
    [ApiController]
    public class AuthController : ControllerBase
    {
        private readonly AuthService _authService; 
        private readonly IConfiguration _configuration; // added back

        public AuthController(AuthService authService, IConfiguration configuration)
        {
            _authService = authService;
            _configuration = configuration;
        }
        
        /// <summary>
        /// Sign in using a Google ID token (credential). The frontend posts { credential }.
        /// The method validates the token, extracts user info and attempts to map to an existing staff
        /// member (by email). If found, returns the staff id and name, otherwise returns a minimal
        /// guest user object (no persistence). A cookie named "user-id" is set to allow subsequent
        /// GET /api/me calls to return the current user.
        /// </summary>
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
                        var cookieOptions = new CookieOptions
                        {
                            HttpOnly = true,
                            Secure = false,
                            SameSite = SameSiteMode.Lax,
                            Expires = DateTimeOffset.UtcNow.AddDays(7)
                        };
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
        [HttpPost("logout")]
        public IActionResult Logout()
        {
            var result = _authService.Logout();
            if (result.DeleteUserIdCookie)
            {
                try
                {
                    Response.Cookies.Delete("user-id");
                }
                catch
                {
                    // ignored
                }
            }

            return Ok(new { Message = "Logged out" });
        }

        /// <summary>
        /// Create a new application user in Pending/Inactive state. This is called by the frontend
        /// when the user confirms account creation after Google sign-in.
        /// </summary>
        [HttpPost("create-user")]
        public async Task<IActionResult> CreateUser([FromBody] CreateUserRequestDto req)
        {
            var dto = new CreateUserRequestDto { UserId = req.UserId, Name = req.Name, Email = req.Email };
            var result = await _authService.CreateUserAsync(dto);

            if (result.Status == AuthResultStatus.Ok && result.Payload != null)
            {
                var u = result.Payload;
                return CreatedAtAction(nameof(Me), new { id = u.Id }, new UserResponseDto(u.Id, u.Name, u.Role, u.Locale) { IsActive = u.IsActive });
            }

            return result.Status switch
            {
                AuthResultStatus.Conflict => Conflict(result.Extra),
                _ => BadRequest(result.Extra)
            };
        }

        public class LinkExternalRequest
        {
            public string UserId { get; set; } = string.Empty;
            public string Provider { get; set; } = string.Empty;
            public string ProviderId { get; set; } = string.Empty;
        }

        /// <summary key=".">
        /// Admin-only: link an external identity to an existing user. Protected by X-Admin-Key header matching configuration.
        /// Usage: set configuration key "AdminApiKey" and send header X-Admin-Key:
        /// </summary>
        [HttpPost("admin/link-external")]
        public async Task<IActionResult> LinkExternal([FromBody] LinkExternalRequest? req)
        {
            if (req == null || string.IsNullOrWhiteSpace(req.UserId) || string.IsNullOrWhiteSpace(req.Provider) || string.IsNullOrWhiteSpace(req.ProviderId))
                return BadRequest(new { Errors = new[] { "Missing required fields: UserId, Provider, ProviderId" } });

            var configuredKey = _configuration["AdminApiKey"];
            if (string.IsNullOrWhiteSpace(configuredKey))
                return StatusCode(500, new { Message = "AdminApiKey not configured on server" });

            if (!Request.Headers.TryGetValue("X-Admin-Key", out var providedKey) || providedKey != configuredKey)
                return Unauthorized(new { Message = "Invalid admin key" });

            var dto = new LinkExternalRequestDto { UserId = req.UserId, Provider = req.Provider, ProviderId = req.ProviderId };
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

        // Protected virtual so tests can override token validation and inject a fake payload
        protected virtual Task<GoogleJsonWebSignature.Payload> ValidateGooglePayloadAsync(string credential)
        {
            var settings = new GoogleJsonWebSignature.ValidationSettings();
            var clientId = _configuration["Google:ClientId"];
            if (!string.IsNullOrWhiteSpace(clientId))
                settings.Audience = new[] { clientId };
            return GoogleJsonWebSignature.ValidateAsync(credential, settings);
        }
    }
}
