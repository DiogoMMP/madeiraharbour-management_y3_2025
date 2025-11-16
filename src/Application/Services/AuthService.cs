// filepath: src/Application/Services/AuthService.cs
using DataModel.DTO;
using Domain.Repository;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Storage; // for IDbContextTransaction

namespace Application.Services
{
    
    /// <summary>
    /// Auth application service that encapsulates the authentication and user linking workflows.
    /// This service is web-agnostic; the caller handles HTTP concerns like cookies and headers.
    /// </summary>
    public class AuthService
    {
        private readonly IUserRepository _userRepository;
        private readonly DataModel.Repository.ExternalIdentityRepository _externalIdentityRepository;
        private readonly DbContext _dbContext;

        /// <summary>
        /// Constructor
        /// </summary>
        /// <param name="userRepository">
        /// The user repository to look up application users.
        /// </param>
        /// <param name="externalIdentityRepository">
        /// The external identity repository to look up and create external identity links.
        /// </param>
        /// <param name="dbContext">
        /// The database context for transaction management.
        /// </param>
        public AuthService(
            IUserRepository userRepository,
            DataModel.Repository.ExternalIdentityRepository externalIdentityRepository,
            DbContext dbContext)
        {
            _userRepository = userRepository;
            _externalIdentityRepository = externalIdentityRepository;
            _dbContext = dbContext;
        }

        /// <summary>
        /// Handles sign-in using an already validated provider payload.
        /// </summary>
        public async Task<AuthResult<AuthUserDto>> SignInWithGoogleAsync(GooglePayloadDto payload)
        {
            var email = payload.Email ;
            var name = payload.Name ;
            var subject = payload.Subject ;
            var emailVerified = payload.EmailVerified;
            var provider = "google";

            IDbContextTransaction? tx = null;
            try { tx = await _dbContext.Database.BeginTransactionAsync(); } catch { /* non-relational provider (e.g., InMemory) */ }

            try
            {
                // 1) Try to find an external identity linking this provider+id
                var existingExt = await _externalIdentityRepository.FindAsync(provider, subject);
                if (existingExt != null)
                {
                    var appUser = await _userRepository.GetByUserIdAsync(existingExt.UserId);
                    if (appUser == null)
                    {
                        if (tx != null) await tx.RollbackAsync();
                        return AuthResult<AuthUserDto>.NotFound(new { Message = "AUTH.USER_NOT_REGISTERED" });
                    }

                    // If the user exists but is inactive, auto-activate on successful provider auth
                    if (appUser.GetStatus() != Domain.Model.User.ValueObjects.Status.Active)
                    {
                        var activated = await _userRepository.UpdateStatusAsync(appUser.GetUserId(), Domain.Model.User.ValueObjects.Status.Active);
                        if (activated == null)
                        {
                            if (tx != null) await tx.RollbackAsync();
                            return AuthResult<AuthUserDto>.Unauthorized(new { Errors = new[] { "AUTH.USER_INACTIVE" } });
                        }
                        appUser = activated;
                    }

                    if (tx != null) await tx.CommitAsync();

                    var dto = new AuthUserDto
                    {
                        Id = appUser.GetUserId(),
                        Name = appUser.GetName(),
                        Role = appUser.GetRole().ToString(),
                        IsActive = true,
                        Locale = payload.Locale
                    };
                    return AuthResult<AuthUserDto>.Ok(dto, userIdCookie: appUser.GetUserId());
                }

                // 2) No external identity: if email present, try to find a local user by email
                if (!string.IsNullOrWhiteSpace(email))
                {
                    var existingUserByEmail = await _userRepository.GetByEmailAsync(email);
                    if (existingUserByEmail != null)
                    {
                        if (emailVerified)
                        {
                            try
                            {
                                await _externalIdentityRepository.CreateAsync(new DataModel.Model.ExternalIdentityModel
                                {
                                    Provider = provider,
                                    ProviderId = subject,
                                    UserId = existingUserByEmail.GetUserId()
                                });

                                // Auto-activate linked user if currently inactive
                                if (existingUserByEmail.GetStatus() != Domain.Model.User.ValueObjects.Status.Active)
                                {
                                    var activated = await _userRepository.UpdateStatusAsync(existingUserByEmail.GetUserId(), Domain.Model.User.ValueObjects.Status.Active);
                                    if (activated != null)
                                    {
                                        existingUserByEmail = activated;
                                    }
                                }

                                if (tx != null) await tx.CommitAsync();

                                var isActive = existingUserByEmail.GetStatus() == Domain.Model.User.ValueObjects.Status.Active;
                                if (!isActive)
                                {
                                    return AuthResult<AuthUserDto>.Unauthorized(new { Errors = new[] { "AUTH.USER_INACTIVE" } });
                                }

                                var dto = new AuthUserDto
                                {
                                    Id = existingUserByEmail.GetUserId(),
                                    Name = existingUserByEmail.GetName(),
                                    Role = existingUserByEmail.GetRole().ToString(),
                                    IsActive = true,
                                    Locale = payload.Locale
                                };
                                return AuthResult<AuthUserDto>.Ok(dto, userIdCookie: existingUserByEmail.GetUserId());
                            }
                            catch (DbUpdateException)
                            {
                                if (tx != null) await tx.RollbackAsync();
                                var extRetry = await _externalIdentityRepository.FindAsync(provider, subject);
                                if (extRetry != null)
                                {
                                    var appUser2 = await _userRepository.GetByUserIdAsync(extRetry.UserId);
                                    if (appUser2 != null)
                                    {
                                        // Auto-activate if necessary
                                        if (appUser2.GetStatus() != Domain.Model.User.ValueObjects.Status.Active)
                                        {
                                            var activated2 = await _userRepository.UpdateStatusAsync(appUser2.GetUserId(), Domain.Model.User.ValueObjects.Status.Active);
                                            if (activated2 != null) appUser2 = activated2;
                                        }

                                        if (appUser2.GetStatus() == Domain.Model.User.ValueObjects.Status.Active)
                                        {
                                            var dto2 = new AuthUserDto
                                            {
                                                Id = appUser2.GetUserId(),
                                                Name = appUser2.GetName(),
                                                Role = appUser2.GetRole().ToString(),
                                                IsActive = true,
                                                Locale = payload.Locale
                                            };
                                            return AuthResult<AuthUserDto>.Ok(dto2, userIdCookie: appUser2.GetUserId());
                                        }
                                    }
                                }
                                return AuthResult<AuthUserDto>.Conflict(new { Message = "Failed to link external account due to concurrent operation. Try signing in again." });
                            }
                        }

                        if (tx != null) await tx.RollbackAsync();
                        return AuthResult<AuthUserDto>.Unauthorized(new { Message = "Email not verified by provider; confirm linking on the client.", SuggestLink = true, Email = email });
                    }
                }

                if (tx != null) await tx.RollbackAsync();
                return AuthResult<AuthUserDto>.NotFound(new { Message = "No local user found for this email. The account must be created by an administrator.", Email = email, Name = name });
            }
            finally
            {
                if (tx != null)
                {
                    await tx.DisposeAsync();
                }
            }
        }

        /// <summary>
        /// Looks up the current user by a cookie value (user id or email) using the user repository.
        /// Returns Unauthorized if missing, not found, or inactive.
        /// </summary>
        public async Task<AuthResult<AuthUserDto>> MeAsync(string? userIdCookie)
        {
            if (string.IsNullOrWhiteSpace(userIdCookie))
                return AuthResult<AuthUserDto>.Unauthorized();

            var key = userIdCookie.Trim();
            // 1) Try direct user-id lookup
            var user = await _userRepository.GetByUserIdAsync(key);

            // 2) If not found and looks like an email, try email lookup (normalized lower)
            if (user == null && key.Contains('@'))
            {
                var emailNormalized = key.ToLowerInvariant();
                user = await _userRepository.GetByEmailAsync(emailNormalized);
            }

            if (user == null)
                return AuthResult<AuthUserDto>.Unauthorized();

            // Note: Do not reject inactive users here; we want an authenticated principal
            // so that [Authorize(Roles=...)] can produce 403 (forbidden) when role mismatches occur.
            var isActive = user.GetStatus() == Domain.Model.User.ValueObjects.Status.Active;

            var dto = new AuthUserDto
            {
                Id = user.GetUserId(),
                Name = user.GetName(),
                Role = user.GetRole().ToString(),
                IsActive = isActive,
                Locale = null
            };
            return AuthResult<AuthUserDto>.Ok(dto);
        }

        /// <summary>
        /// Logs out the current user by clearing the session cookie.
        /// It should receive the cookie from the caller and return an AuthResult indicating the cookie should be deleted.
        /// </summary>
        /// <returns>
        /// An AuthResult indicating the logout status.
        /// </returns>
        public AuthResult<object> Logout()
        {
            // TODO: NEED TO CLEAN TOKEN/SESSION STORE
            return AuthResult<object>.DeleteCookieOk(new { Message = "Logged out" });
        }

        /// <summary>
        /// Links an external identity to an existing user account.
        /// </summary>
        /// <param name="req">
        /// The link external request DTO containing UserId, Provider, and ProviderId.
        /// </param>
        /// <returns>
        /// An AuthResult indicating the link status.
        /// </returns>
        public async Task<AuthResult<object>> LinkExternalAsync(LinkExternalRequestDto? req)
        {
            if (req == null || string.IsNullOrWhiteSpace(req.UserId) || string.IsNullOrWhiteSpace(req.Provider) || string.IsNullOrWhiteSpace(req.ProviderId))
                return AuthResult<object>.BadRequest(new { Errors = new[] { "Missing required fields: UserId, Provider, ProviderId" } });

            var user = await _userRepository.GetByUserIdAsync(req.UserId);
            if (user == null)
                return AuthResult<object>.NotFound(new { Message = "User not found" });

            try
            {
                await _externalIdentityRepository.CreateAsync(new DataModel.Model.ExternalIdentityModel
                {
                    Provider = req.Provider,
                    ProviderId = req.ProviderId,
                    UserId = req.UserId
                });
                return AuthResult<object>.Ok(new { Message = "External identity linked" });
            }
            catch (DbUpdateException)
            {
                var existing = await _externalIdentityRepository.FindAsync(req.Provider, req.ProviderId);
                if (existing != null)
                    return AuthResult<object>.Conflict(new { Message = "This external identity is already linked to a user." });

                return AuthResult<object>.Conflict(new { Message = "Failed to link external identity due to a database error." });
            }
        }
    }
}
