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
        private readonly DataModel.Repository.ExternalIdentityRepository _externalIdentityRepository;
        private readonly Microsoft.EntityFrameworkCore.DbContext _dbContext;

        public AuthController(IConfiguration configuration, IStaffRepository staffRepository, Domain.Repository.IUserRepository userRepository, DataModel.Repository.ExternalIdentityRepository externalIdentityRepository, Microsoft.EntityFrameworkCore.DbContext dbContext)
        {
            _configuration = configuration;
            _staffRepository = staffRepository;
            _userRepository = userRepository;
            _externalIdentityRepository = externalIdentityRepository;
            _dbContext = dbContext;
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

                var payload = await ValidateGooglePayloadAsync(request.Credential);

                var email = payload.Email ?? string.Empty;
                var name = payload.Name ?? email;
                var subject = payload.Subject ?? string.Empty; // provider stable id
                var emailVerified = payload.EmailVerified;
                var provider = "google";

                // Secure flow: check ExternalIdentity table first inside a transaction to avoid races
                using (var tx = await _dbContext.Database.BeginTransactionAsync())
                {
                    // 1) Try to find an external identity linking this provider+id
                    var existingExt = await _externalIdentityRepository.FindAsync(provider, subject);
                    if (existingExt != null)
                    {
                        // Load the application user by the linked user id
                        var appUser = await _userRepository.GetByUserIdAsync(existingExt.UserId);
                        if (appUser == null)
                        {
                            // Link exists but user missing: treat as not found
                            await tx.RollbackAsync();
                            return NotFound(new { Message = "Linked user not found. Please contact support." });
                        }

                        if (appUser.GetStatus() != Status.Active)
                        {
                            await tx.RollbackAsync();
                            return Unauthorized(new { Errors = new[] { "User account is inactive. Contact an administrator to activate the account." } });
                        }

                        // commit transaction (read-only) and sign-in
                        await tx.CommitAsync();

                        var userId = appUser.GetUserId();
                        var displayName = appUser.GetName();
                        var role = appUser.GetRole().ToString();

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

                    // 2) No external identity: if email present, try to find a local user by email
                    if (!string.IsNullOrWhiteSpace(email))
                    {
                        var existingUserByEmail = await _userRepository.GetByEmailAsync(email);

                        if (existingUserByEmail != null)
                        {
                            // Only auto-link if provider asserts the email is verified
                            if (emailVerified)
                            {
                                // Create external identity linking the provider id to this user
                                try
                                {
                                    await _externalIdentityRepository.CreateAsync(new DataModel.Model.ExternalIdentityModel
                                    {
                                        Provider = provider,
                                        ProviderId = subject,
                                        UserId = existingUserByEmail.GetUserId()
                                    });

                                    await tx.CommitAsync();

                                    // Sign in the existing user
                                    if (existingUserByEmail.GetStatus() != Status.Active)
                                    {
                                        return Unauthorized(new { Errors = new[] { "User account is inactive. Contact an administrator to activate the account." } });
                                    }

                                    var cookieOptions = new CookieOptions
                                    {
                                        HttpOnly = true,
                                        Secure = false,
                                        SameSite = SameSiteMode.Lax,
                                        Expires = DateTimeOffset.UtcNow.AddDays(7)
                                    };
                                    Response.Cookies.Append("user-id", existingUserByEmail.GetUserId(), cookieOptions);

                                    return Ok(new UserResponse(existingUserByEmail.GetUserId(), existingUserByEmail.GetName(), existingUserByEmail.GetRole().ToString(), payload.Locale) { IsActive = true });
                                }
                                catch (Microsoft.EntityFrameworkCore.DbUpdateException dbEx)
                                {
                                    // Unique constraint may have been violated due to race; attempt to lookup again
                                    await tx.RollbackAsync();
                                    var extRetry = await _externalIdentityRepository.FindAsync(provider, subject);
                                    if (extRetry != null)
                                    {
                                        var appUser2 = await _userRepository.GetByUserIdAsync(extRetry.UserId);
                                        if (appUser2 != null && appUser2.GetStatus() == Status.Active)
                                        {
                                            var cookieOptions = new CookieOptions
                                            {
                                                HttpOnly = true,
                                                Secure = false,
                                                SameSite = SameSiteMode.Lax,
                                                Expires = DateTimeOffset.UtcNow.AddDays(7)
                                            };
                                            Response.Cookies.Append("user-id", appUser2.GetUserId(), cookieOptions);
                                            return Ok(new UserResponse(appUser2.GetUserId(), appUser2.GetName(), appUser2.GetRole().ToString(), payload.Locale) { IsActive = true });
                                        }
                                    }

                                    return Conflict(new { Message = "Failed to link external account due to concurrent operation. Try signing in again." });
                                }
                            }
                            else
                            {
                                // Email not verified by provider: do not auto-link. Client should prompt the user to confirm linking.
                                await tx.RollbackAsync();
                                return Unauthorized(new { Message = "Email not verified by provider; confirm linking on the client.", SuggestLink = true, Email = email });
                            }
                        }
                    }

                    // 3) No local user found: do NOT auto-create user. Admin must create the user first.
                    // Roll back and inform the client that the account must be provisioned by an administrator.
                    await tx.RollbackAsync();
                    return NotFound(new { Message = "No local user found for this email. The account must be created by an administrator.", Email = email, Name = name });
                }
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

            // Prevent duplicates by UserId
            var existingByUserId = await _userRepository.GetByUserIdAsync(userId);
            if (existingByUserId != null)
                return Conflict(new { Message = "A user with this user id already exists." });

            // Prevent duplicate emails across users (case-insensitive)
            var existingByEmail = await _userRepository.GetByEmailAsync(emailNormalized);
            if (existingByEmail != null)
                return Conflict(new { Message = "A user with this email already exists." });

            // Create user storing normalized email
            var userEmailToStore = emailNormalized;
            var newUser = new User(userId, req.Name ?? string.Empty, userEmailToStore, Role.Pending, Status.Inactive);
            var created = await _userRepository.AddAsync(newUser);

            return CreatedAtAction(nameof(Me), new { id = created?.GetUserId() }, new UserResponse(created?.GetUserId() ?? string.Empty, created?.GetName() ?? string.Empty, created?.GetRole().ToString() ?? "Pending", null) { IsActive = false });
        }

        public class LinkExternalRequest
        {
            public string UserId { get; set; } = string.Empty;
            public string Provider { get; set; } = string.Empty;
            public string ProviderId { get; set; } = string.Empty;
        }

        /// <summary>
        /// Admin-only: link an external identity to an existing user. Protected by X-Admin-Key header matching configuration.
        /// Usage: set configuration key "AdminApiKey" and send header X-Admin-Key: <key>.
        /// </summary>
        [HttpPost("admin/link-external")]
        public async Task<IActionResult> LinkExternal([FromBody] LinkExternalRequest req)
        {
            // Simple admin auth using a configured admin API key (adjust to your project's auth model)
            if (req == null || string.IsNullOrWhiteSpace(req.UserId) || string.IsNullOrWhiteSpace(req.Provider) || string.IsNullOrWhiteSpace(req.ProviderId))
                return BadRequest(new { Errors = new[] { "Missing required fields: UserId, Provider, ProviderId" } });

            var configuredKey = _configuration["AdminApiKey"];
            if (string.IsNullOrWhiteSpace(configuredKey))
                return StatusCode(500, new { Message = "AdminApiKey not configured on server" });

            if (!Request.Headers.TryGetValue("X-Admin-Key", out var providedKey) || providedKey != configuredKey)
                return Unauthorized(new { Message = "Invalid admin key" });

            // Ensure user exists
            var user = await _userRepository.GetByUserIdAsync(req.UserId);
            if (user == null)
                return NotFound(new { Message = "User not found" });

            // Create external identity linking
            try
            {
                await _externalIdentityRepository.CreateAsync(new DataModel.Model.ExternalIdentityModel
                {
                    Provider = req.Provider,
                    ProviderId = req.ProviderId,
                    UserId = req.UserId
                });

                return Ok(new { Message = "External identity linked" });
            }
            catch (Microsoft.EntityFrameworkCore.DbUpdateException)
            {
                // Likely a unique constraint violation or concurrent creation
                var existing = await _externalIdentityRepository.FindAsync(req.Provider, req.ProviderId);
                if (existing != null)
                    return Conflict(new { Message = "This external identity is already linked to a user." });

                return Conflict(new { Message = "Failed to link external identity due to a database error." });
            }
        }

        // Protected virtual so tests can override token validation and inject a fake payload
        protected virtual Task<Google.Apis.Auth.GoogleJsonWebSignature.Payload> ValidateGooglePayloadAsync(string credential)
        {
            var settings = new Google.Apis.Auth.GoogleJsonWebSignature.ValidationSettings();
            var clientId = _configuration["Google:ClientId"];
            if (!string.IsNullOrWhiteSpace(clientId))
                settings.Audience = new[] { clientId };

            return Google.Apis.Auth.GoogleJsonWebSignature.ValidateAsync(credential, settings);
        }
    }
}
