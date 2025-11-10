// filepath: src/WebApi/Api/routes/AuthController.cs
using System;
using System.Linq;
using System.Threading.Tasks;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Extensions.Configuration;
using Google.Apis.Auth;
using Domain.Repository;
using Microsoft.AspNetCore.Http;

namespace Api.routes
{
    [Route("api/[controller]")]
    [ApiController]
    public class AuthController : ControllerBase
    {
        private readonly IConfiguration _configuration;
        private readonly IStaffRepository _staffRepository;

        public AuthController(IConfiguration configuration, IStaffRepository staffRepository)
        {
            _configuration = configuration;
            _staffRepository = staffRepository;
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
            public string? Locale { get; set; }

            public UserResponse(string id, string name, string role, string? locale)
            {
                Id = id;
                Name = name;
                Role = role;
                Locale = locale;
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

                // Try to find a staff member with this email
                var staffs = await _staffRepository.GetStaffsAsync();
                var staff = staffs.FirstOrDefault(s => string.Equals(s.GetEmail().Value, email, StringComparison.OrdinalIgnoreCase));

                string userId;
                string displayName;
                string role = "user";

                if (staff != null)
                {
                    userId = staff.GetStaffMemberId().Value;
                    displayName = staff.GetName().Value ?? name;
                }
                else
                {
                    userId = subject;
                    displayName = name ?? subject;
                    role = "guest";
                }

                // Set a cookie so subsequent requests can identify the user (simple session mechanism for dev)
                var cookieOptions = new CookieOptions
                {
                    HttpOnly = true,
                    Secure = false,
                    SameSite = SameSiteMode.Lax,
                    Expires = DateTimeOffset.UtcNow.AddDays(7)
                };

                Response.Cookies.Append("user-id", userId, cookieOptions);

                return Ok(new UserResponse(userId, displayName, role, payload.Locale));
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
    }
}
