// filepath: src/Application/Services/AuthService.cs

using DataModel.DTO;
using Domain.Repository;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Storage;
using Microsoft.Extensions.Configuration; // for IDbContextTransaction
using System.IdentityModel.Tokens.Jwt;
using Microsoft.IdentityModel.Tokens;
using System.Security.Claims;
using System.Text;

namespace Application.Services;

/// <summary>
/// Auth application service that encapsulates the authentication and user linking workflows.
/// This service is web-agnostic; the caller handles HTTP concerns like cookies and headers.
/// </summary>
public class AuthService
{
    private readonly IUserRepository _userRepository;
    private readonly DataModel.Repository.ExternalIdentityRepository _externalIdentityRepository;
    private readonly DbContext _dbContext;
    private readonly EmailService? _emailService;
    private readonly IConfiguration? _configuration;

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
    /// <param name="emailService">
    /// The email service for sending activation emails.
    /// </param>
    /// <param name="configuration">
    /// The configuration service for accessing app settings.
    /// </param>
    public AuthService(
        IUserRepository userRepository,
        DataModel.Repository.ExternalIdentityRepository externalIdentityRepository,
        DbContext dbContext,
        EmailService? emailService = null,
        IConfiguration? configuration = null)
    {
        _userRepository = userRepository;
        _externalIdentityRepository = externalIdentityRepository;
        _dbContext = dbContext;
        _emailService = emailService;
        _configuration = configuration;
    }

    /// <summary>
    /// Handles sign-in using an already validated provider payload.
    /// </summary>
    public async Task<AuthResult<AuthUserDto>> SignInWithGoogleAsync(GooglePayloadDto payload)
    {
        var email = payload.Email;
        var name = payload.Name;
        var subject = payload.Subject;
        var emailVerified = payload.EmailVerified;
        var provider = "google";

        IDbContextTransaction? tx = null;
        try
        {
            tx = await _dbContext.Database.BeginTransactionAsync();
        }
        catch
        {
            /* non-relational provider (e.g., InMemory) */
        }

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

                // If the user exists but is inactive, send activation link
                if (appUser.GetStatus() != Domain.Model.User.ValueObjects.Status.Active)
                {
                    if (tx != null) await tx.RollbackAsync();

                    // Send activation link to user's email
                    try
                    {
                        var activationResult = await SendActivationLinkAsync(appUser.GetUserId());

                        if (activationResult.Status == AuthResultStatus.Ok)
                        {
                            return AuthResult<AuthUserDto>.Unauthorized(new
                            {
                                Errors = new[] { "AUTH.USER_INACTIVE" },
                                Message =
                                    "A sua conta está inativa. Foi enviada uma mensagem para o seu email para ativar a conta. Por favor, verifique a sua caixa de entrada.",
                                ActivationEmailSent = true
                            });
                        }
                        else
                        {
                            return AuthResult<AuthUserDto>.Unauthorized(new
                            {
                                Errors = new[] { "AUTH.USER_INACTIVE" },
                                Message =
                                    "A sua conta está inativa. Não foi possível enviar o email de ativação. Por favor, contacte um administrador.",
                                ActivationEmailSent = false
                            });
                        }
                    }
                    catch (Exception ex)
                    {
                        Console.WriteLine($"[AuthService] Error sending activation link: {ex.Message}");
                        return AuthResult<AuthUserDto>.Unauthorized(new
                        {
                            Errors = new[] { "AUTH.USER_INACTIVE" },
                            Message = "A sua conta está inativa. Contacte um administrador para a ativar.",
                            ActivationEmailSent = false
                        });
                    }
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
                // If the Google payload contains a picture URL, persist it for the user only if they didn't opt-out
                if (!string.IsNullOrWhiteSpace(payload.Picture) && !appUser.GetPictureOptOut())
                {
                    try
                    {
                        await _userRepository.UpdatePictureAsync(appUser.GetUserId(), payload.Picture);
                        dto.Picture = payload.Picture;
                    }
                    catch (Exception ex)
                    {
                        Console.WriteLine($"[AuthService] Warning: failed to save picture for {appUser.GetUserId()}: {ex.Message}");
                    }
                }
                else
                {
                    // if user opted out, do not include picture in DTO
                    dto.Picture = appUser.GetPictureOptOut() ? null : appUser.GetPictureUrl();
                }

                return AuthResult<AuthUserDto>.Ok(dto, userIdCookie: appUser.GetUserId());
            }

            // 2) No external identity: if email present, try to find a local user by email
            if (!string.IsNullOrWhiteSpace(email))
            {
                var existingUserByEmail = await _userRepository.GetByEmailAsync(email);
                if (existingUserByEmail != null)
                {
                    // If the local user exists but is inactive -> send activation link
                    if (existingUserByEmail.GetStatus() != Domain.Model.User.ValueObjects.Status.Active)
                    {
                        if (tx != null) await tx.RollbackAsync();

                        // Send activation link to user's email
                        try
                        {
                            var activationResult = await SendActivationLinkAsync(existingUserByEmail.GetUserId());

                            if (activationResult.Status == AuthResultStatus.Ok)
                            {
                                return AuthResult<AuthUserDto>.Unauthorized(new
                                {
                                    Errors = new[] { "AUTH.USER_INACTIVE" },
                                    Message =
                                        "A sua conta está inativa. Foi enviada uma mensagem para o seu email para ativar a conta. Por favor, verifique a sua caixa de entrada.",
                                    ActivationEmailSent = true
                                });
                            }
                            else
                            {
                                return AuthResult<AuthUserDto>.Unauthorized(new
                                {
                                    Errors = new[] { "AUTH.USER_INACTIVE" },
                                    Message =
                                        "A sua conta está inativa. Não foi possível enviar o email de ativação. Por favor, contacte um administrador.",
                                    ActivationEmailSent = false
                                });
                            }
                        }
                        catch (Exception ex)
                        {
                            Console.WriteLine($"[AuthService] Error sending activation link: {ex.Message}");
                            return AuthResult<AuthUserDto>.Unauthorized(new
                            {
                                Errors = new[] { "AUTH.USER_INACTIVE" },
                                Message = "A sua conta está inativa. Contacte um administrador para a ativar.",
                                ActivationEmailSent = false
                            });
                        }
                    }

                    // If user is active and provider email verified, link external identity and sign in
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

                            // preserve current status (already active)
                            if (tx != null) await tx.CommitAsync();

                            var dto = new AuthUserDto
                            {
                                Id = existingUserByEmail.GetUserId(),
                                Name = existingUserByEmail.GetName(),
                                Role = existingUserByEmail.GetRole().ToString(),
                                IsActive = true,
                                Locale = payload.Locale
                            };
                            if (!string.IsNullOrWhiteSpace(payload.Picture) && !existingUserByEmail.GetPictureOptOut())
                            {
                                try
                                {
                                    await _userRepository.UpdatePictureAsync(existingUserByEmail.GetUserId(),
                                        payload.Picture);
                                    dto.Picture = payload.Picture;
                                }
                                catch (Exception ex)
                                {
                                    Console.WriteLine($"[AuthService] Warning: failed to save picture for {existingUserByEmail.GetUserId()}: {ex.Message}");
                                }
                            }
                            else
                            {
                                dto.Picture = existingUserByEmail.GetPictureOptOut() ? null : existingUserByEmail.GetPictureUrl();
                            }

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
                                        if (!string.IsNullOrWhiteSpace(payload.Picture) && !appUser2.GetPictureOptOut())
                                        {
                                            try
                                            {
                                                await _userRepository.UpdatePictureAsync(appUser2.GetUserId(),
                                                    payload.Picture);
                                                dto2.Picture = payload.Picture;
                                            }
                                            catch (Exception ex)
                                            {
                                                Console.WriteLine($"[AuthService] Warning: failed to save picture for {appUser2.GetUserId()}: {ex.Message}");
                                            }
                                        }
                                        else
                                        {
                                            dto2.Picture = appUser2.GetPictureOptOut() ? null : appUser2.GetPictureUrl();
                                        }

                                        return AuthResult<AuthUserDto>.Ok(dto2, userIdCookie: appUser2.GetUserId());
                                    }

                                    // If user is inactive, send activation link
                                    try
                                    {
                                        var activationResult = await SendActivationLinkAsync(appUser2.GetUserId());

                                        if (activationResult.Status == AuthResultStatus.Ok)
                                        {
                                            return AuthResult<AuthUserDto>.Unauthorized(new
                                            {
                                                Errors = new[] { "AUTH.USER_INACTIVE" },
                                                Message =
                                                    "A sua conta está inativa. Foi enviada uma mensagem para o seu email para ativar a conta. Por favor, verifique a sua caixa de entrada.",
                                                ActivationEmailSent = true
                                            });
                                        }
                                        else
                                        {
                                            return AuthResult<AuthUserDto>.Unauthorized(new
                                            {
                                                Errors = new[] { "AUTH.USER_INACTIVE" },
                                                Message =
                                                    "A sua conta está inativa. Não foi possível enviar o email de ativação. Por favor, contacte um administrador.",
                                                ActivationEmailSent = false
                                            });
                                        }
                                    }
                                    catch (Exception ex)
                                    {
                                        Console.WriteLine($"[AuthService] Error sending activation link: {ex.Message}");
                                        return AuthResult<AuthUserDto>.Unauthorized(new
                                        {
                                            Errors = new[] { "AUTH.USER_INACTIVE" },
                                            Message =
                                                "A sua conta está inativa. Contacte um administrador para a ativar.",
                                            ActivationEmailSent = false
                                        });
                                    }
                                }
                            }

                            return AuthResult<AuthUserDto>.Conflict(new
                            {
                                Message =
                                    "Failed to link external account due to concurrent operation. Try signing in again."
                            });
                        }
                    }

                    // If we reach here, the provider did not verify the email and the user is active (or other case)
                    if (tx != null) await tx.RollbackAsync();
                    return AuthResult<AuthUserDto>.Unauthorized(new
                    {
                        Message = "Email not verified by provider; confirm linking on the client.",
                        SuggestLink = true, Email = email
                    });
                }
            }

            if (tx != null) await tx.RollbackAsync();
            return AuthResult<AuthUserDto>.NotFound(new
            {
                Message = "No local user found for this email. The account must be created by an administrator.",
                Email = email, Name = name
            });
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

        // If user is inactive, deny (align with unit tests expectations)
        var isActive = user.GetStatus() == Domain.Model.User.ValueObjects.Status.Active;
        if (!isActive)
        {
            return AuthResult<AuthUserDto>.Unauthorized();
        }

        var dto = new AuthUserDto
        {
            Id = user.GetUserId(),
            Name = user.GetName(),
            Role = user.GetRole().ToString(),
            IsActive = isActive,
            Locale = null
        };
        // include stored picture if any, but respect opt-out
        dto.Picture = user.GetPictureOptOut() ? null : user.GetPictureUrl();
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
        if (req == null || string.IsNullOrWhiteSpace(req.UserId) || string.IsNullOrWhiteSpace(req.Provider) ||
            string.IsNullOrWhiteSpace(req.ProviderId))
            return AuthResult<object>.BadRequest(new
                { Errors = new[] { "Missing required fields: UserId, Provider, ProviderId" } });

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
                return AuthResult<object>.Conflict(new
                    { Message = "This external identity is already linked to a user." });

            return AuthResult<object>.Conflict(new
                { Message = "Failed to link external identity due to a database error." });
        }
    }

    /// <summary>
    /// Sends an activation link to the user's email. The link expires after 1 minute.
    /// </summary>
    /// <param name="userId">The business user ID (e.g., "u1234").</param>
    /// <returns>AuthResult with success/error message.</returns>
    public async Task<AuthResult<ActivationLinkResponseDto>> SendActivationLinkAsync(string userId)
    {
        var user = await _userRepository.GetByUserIdAsync(userId);
        if (user == null)
            return AuthResult<ActivationLinkResponseDto>.NotFound(new { Message = "User not found" });

        if (user.GetStatus() == Domain.Model.User.ValueObjects.Status.Active)
            return AuthResult<ActivationLinkResponseDto>.BadRequest(new { Message = "User is already active" });

        var secret = _configuration?["ActivationToken:Secret"] ?? _configuration?["Jwt:Secret"];
        if (string.IsNullOrWhiteSpace(secret))
            return AuthResult<ActivationLinkResponseDto>.BadRequest(new
                { Message = "Server configuration error: missing JWT secret" });

        var tokenHandler = new JwtSecurityTokenHandler();
        var key = Encoding.UTF8.GetBytes(secret);
        var expiresAt = DateTime.UtcNow.AddMinutes(1);

        var tokenDescriptor = new SecurityTokenDescriptor
        {
            Subject = new ClaimsIdentity(new[] { new Claim("userId", userId) }),
            Expires = expiresAt,
            SigningCredentials = new SigningCredentials(new SymmetricSecurityKey(key),
                SecurityAlgorithms.HmacSha256Signature)
        };

        var token = tokenHandler.CreateToken(tokenDescriptor);
        var tokenString = tokenHandler.WriteToken(token);

        var backendBase = _configuration?["Backend:BaseUrl"] ??
                          _configuration?["WebApi:BaseUrl"] ?? "https://localhost:7166";
        var frontendBase = _configuration?["Frontend:BaseUrl"] ?? "http://localhost:4200";
        var activationUrl =
            $"{backendBase}/auth/activate?token={tokenString}&redirect={Uri.EscapeDataString(frontendBase)}";

        if (_emailService == null)
            return AuthResult<ActivationLinkResponseDto>.BadRequest(new
                { Message = "Email service not configured" });

        try
        {
            await _emailService.SendActivationEmailAsync(user.GetEmail(), user.GetName(), activationUrl);

            var response = new ActivationLinkResponseDto
            {
                Message = "Aguarde pela confirmação no email",
                ExpiresAt = expiresAt,
                ActivationUrl = activationUrl // apenas para debug/dev
            };

            return AuthResult<ActivationLinkResponseDto>.Ok(response);
        }
        catch
        {
            return AuthResult<ActivationLinkResponseDto>.BadRequest(new
                { Message = "Failed to send activation email. Please contact support." });
        }
    }

    /// <summary>
    /// Activates a user by ID (sets status to Active).
    /// If user has Role=Pending, also updates it to Guest.
    /// </summary>
    /// <param name="userId">The business user ID.</param>
    /// <returns>AuthResult indicating success or failure.</returns>
    public async Task<AuthResult<object>> ActivateUserByIdAsync(string userId)
    {
        if (string.IsNullOrWhiteSpace(userId))
            return AuthResult<object>.BadRequest(new { Message = "User ID is required" });

        var user = await _userRepository.GetByUserIdAsync(userId);
        if (user == null)
            return AuthResult<object>.NotFound(new { Message = "User not found" });

        if (user.GetStatus() == Domain.Model.User.ValueObjects.Status.Active)
            return AuthResult<object>.Ok(new { Message = "User is already active" });

        var rolePending = user.GetRole() == Domain.Model.User.ValueObjects.Role.Pending;

        var activatedUser =
            await _userRepository.UpdateStatusAsync(userId, Domain.Model.User.ValueObjects.Status.Active);

        if (activatedUser == null)
            return AuthResult<object>.BadRequest(new { Message = "Failed to activate user" });

        if (rolePending)
        {
            var updatedUser = await _userRepository.AddRoleAsync(userId, Domain.Model.User.ValueObjects.Role.Guest);
            if (updatedUser == null)
            {
                Console.WriteLine(
                    $"[AuthService] Warning: Failed to update role from Pending to Guest for user {userId}");
            }

            return AuthResult<object>.Ok(new
            {
                Message =
                    "Ativação feita com sucesso! Por favor, contacte um administrador para atribuir um role definitivo.",
                RoleChanged = true,
                NewRole = "Guest"
            });
        }

        return AuthResult<object>.Ok(new { Message = "User activated successfully" });
    }
}

