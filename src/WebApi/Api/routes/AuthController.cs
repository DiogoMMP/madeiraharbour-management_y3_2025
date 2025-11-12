// filepath: src/WebApi/Api/routes/AuthController.cs
using System;
using System.Linq;
using System.Threading.Tasks;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Extensions.Configuration;
using Google.Apis.Auth;
using Domain.Repository;
using Domain.Model.User.Entities;
using Domain.Model.User.ValueObjects;
using Microsoft.AspNetCore.Http;

namespace Api.routes
{
    [Route("api/[controller]")]
    [ApiController]
    public class AuthController : ControllerBase
    {
        private readonly IConfiguration _configuration;
        private readonly IStaffRepository _staffRepository;
        private readonly Domain.Repository.IUserRepository _userRepository;

        public AuthController(IConfiguration configuration, IStaffRepository staffRepository, Domain.Repository.IUserRepository userRepository)
        {
            _configuration = configuration;
            _staffRepository = staffRepository;
            _userRepository = userRepository;
        }

        public class GoogleSignInRequest
        {
            public string Credential { get; set; } = string.Empty;
        }

        public class UserResponse
        {
            public string Id { get; set; } = string.Empty;
            public string Name { get; set; } = string.Empty;
            public string Role { get; set; } = "guest";
            public bool IsActive { get; set; } = false;
            public string? Locale { get; set; }

            public UserResponse(string id, string name, string role, string? locale)
            {
                Id = id;
                Name = name;
                Role = role;
                Locale = locale;
                IsActive = false;
            }
        }

        /// <summary>
        /// Sign in using a Google ID token (credential). The frontend posts { credential }.
        /// The method validates the token, extracts user info and attempts to map to an existing staff
        /// member (by email). If found, returns the staff id and name, otherwise returns a minimal
        /// guest user object (no persistence). A cookie named "user-id" is set to allow subsequent
        /// GET /api/me calls to return the current user.
        /// </summary>
        [HttpPost("google")]
        public async Task<IActionResult> SignInWithGoogle([FromBody] GoogleSignInRequest request)
        {
            if (request == null || string.IsNullOrWhiteSpace(request.Credential))
                return BadRequest(new { Errors = new[] { "Missing credential" } });

            try
            {
                var settings = new Google.Apis.Auth.GoogleJsonWebSignature.ValidationSettings();
                var clientId = _configuration["Google:ClientId"];
                if (!string.IsNullOrWhiteSpace(clientId))
                    settings.Audience = new[] { clientId };

                var payload = await Google.Apis.Auth.GoogleJsonWebSignature.ValidateAsync(request.Credential, settings);

                var email = payload.Email ?? string.Empty;
                var name = payload.Name ?? email;
                var subject = payload.Subject ?? email;

                // First try to find an application user linked to this external auth id
                var appUser = await _userRepository.GetByExternalAuthIdAsync(subject);

                // If an application user exists, respect its role and status
                if (appUser != null)
                {
                    var userId = appUser.GetUserId();
                    var displayName = appUser.GetName();
                    var role = appUser.GetRole().ToString();
                    var isActive = appUser.GetStatus() == Status.Active;

                    if (!isActive)
                    {
                        // Do not create session for inactive users
                        return Unauthorized(new { Errors = new[] { "User account is inactive. Contact an administrator to activate the account." } });
                    }

                    // active: set cookie and return user info
                    var cookieOptions = new CookieOptions
                    {
                        HttpOnly = true,
                        Secure = false,
                        SameSite = SameSiteMode.Lax,
                        Expires = DateTimeOffset.UtcNow.AddDays(7)
                    };
                    Response.Cookies.Append("user-id", userId, cookieOptions);

                    return Ok(new UserResponse(userId, displayName, role, payload.Locale) { IsActive = true });
                }

                // No application user found: try to map to a staff member by email
                var staffs = await _staffRepository.GetStaffsAsync();
                var staff = staffs.FirstOrDefault(s => string.Equals(s.GetEmail().Value, email, StringComparison.OrdinalIgnoreCase));

                if (staff != null)
                {
                    var userId = staff.GetStaffMemberId().Value;
                    var displayName = staff.GetName().Value ?? name;
                    var role = "user";

                    // For staff we consider them active by default (existing staff)
                    var cookieOptions = new CookieOptions
                    {
                        HttpOnly = true,
                        Secure = false,
                        SameSite = SameSiteMode.Lax,
                        Expires = DateTimeOffset.UtcNow.AddDays(7)
                    };
                    Response.Cookies.Append("user-id", userId, cookieOptions);

                    return Ok(new UserResponse(userId, displayName, role, payload.Locale) { IsActive = true });
                }

                // No app user and no staff match: inform the client that the user doesn't exist yet.
                // Do NOT auto-create user here; the frontend should ask the end-user whether to create the account.
                return NotFound(new { Message = "No user found for this Google account.", SuggestedUserId = subject, Email = email, Name = name });

            }
            catch (Google.Apis.Auth.InvalidJwtException)
            {
                return Unauthorized(new { Errors = new[] { "Invalid Google credential" } });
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

            var staffs = await _staffRepository.GetStaffsAsync();
            var staff = staffs.FirstOrDefault(s => string.Equals(s.GetStaffMemberId().Value, userId, StringComparison.OrdinalIgnoreCase)
                                                  || string.Equals(s.GetEmail().Value, userId, StringComparison.OrdinalIgnoreCase));

            if (staff != null)
            {
                var id = staff.GetStaffMemberId().Value;
                var name = staff.GetName().Value ?? string.Empty;
                var role = "user";
                return Ok(new UserResponse(id, name, role, null));
            }

            return Unauthorized();
        }

        /// <summary>
        /// Logs out the current user by clearing the session cookie.
        /// </summary>
        [HttpPost("logout")]
        public IActionResult Logout()
        {
            // Remove the cookie set during login. Using Delete ensures the browser removes it.
            try
            {
                Response.Cookies.Delete("user-id");
            }
            catch
            {
                // ignore any cookie deletion errors; still return OK for idempotency
            }

            return Ok(new { Message = "Logged out" });
        }

        public class CreateUserRequest
        {
            public string UserId { get; set; } = string.Empty;
            public string Name { get; set; } = string.Empty;
            public string Email { get; set; } = string.Empty;
            public string ExternalAuthId { get; set; } = string.Empty;
        }

        /// <summary>
        /// Create a new application user in Pending/Inactive state. This is called by the frontend
        /// when the user confirms account creation after Google sign-in.
        /// </summary>
        [HttpPost("create-user")]
        public async Task<IActionResult> CreateUser([FromBody] CreateUserRequest req)
        {
            // Require at least an email. UserId may be omitted and will be generated by the server.
            if (req == null || string.IsNullOrWhiteSpace(req.Email))
                return BadRequest(new { Errors = new[] { "Missing required fields: Email is required" } });

            // Normalize and validate email
            var emailNormalized = (req.Email ?? string.Empty).Trim().ToLowerInvariant();
            if (string.IsNullOrWhiteSpace(emailNormalized))
                return BadRequest(new { Errors = new[] { "Missing required fields: Email is required" } });

            // If no UserId provided, generate one here so the backend controls IDs.
            var userId = string.IsNullOrWhiteSpace(req.UserId) ? Guid.NewGuid().ToString() : req.UserId;

            // Prevent duplicates: if a user with this ExternalAuthId or UserId already exists, return Conflict
            if (!string.IsNullOrWhiteSpace(req.ExternalAuthId))
            {
                var existingByExternal = await _userRepository.GetByExternalAuthIdAsync(req.ExternalAuthId ?? string.Empty);
                if (existingByExternal != null)
                    return Conflict(new { Message = "A user with this external auth id already exists." });
            }

            var existingByUserId = await _userRepository.GetByUserIdAsync(userId);
            if (existingByUserId != null)
                return Conflict(new { Message = "A user with this user id already exists." });

            // Prevent duplicate emails across users (case-insensitive)
            var existingByEmail = await _userRepository.GetByEmailAsync(emailNormalized);
            if (existingByEmail != null)
                return Conflict(new { Message = "A user with this email already exists." });

            // Create user storing normalized email
            var userEmailToStore = emailNormalized;
            var newUser = new User(userId, req.Name ?? string.Empty, userEmailToStore, Role.Pending, req.ExternalAuthId, Status.Inactive);
            var created = await _userRepository.AddAsync(newUser);

            return CreatedAtAction(nameof(Me), new { id = created?.GetUserId() }, new UserResponse(created?.GetUserId() ?? string.Empty, created?.GetName() ?? string.Empty, created?.GetRole().ToString() ?? "Pending", null) { IsActive = false });
        }
    }
}
