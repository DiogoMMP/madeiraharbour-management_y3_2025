using DataModel.DTO;
using Domain.Model.User.ValueObjects;
using Domain.Repository;

namespace Application.Services;

public class UserService
{
    private readonly IUserRepository _userRepository;
    
    private readonly IPortAuthorityOfficerRepository _portAuthorityOfficerRepository;
    private readonly IShippingAgentRepresentativeRepository _shippingAgentRepresentativeRepository;
    
    public UserService(IUserRepository userRepository, IPortAuthorityOfficerRepository portAuthorityOfficerRepository,
        IShippingAgentRepresentativeRepository shippingAgentRepresentativeRepository)
    {
        _userRepository = userRepository;
        _portAuthorityOfficerRepository = portAuthorityOfficerRepository;
        _shippingAgentRepresentativeRepository = shippingAgentRepresentativeRepository; 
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

        var isActive = user.GetStatus() == Status.Active;
        var roleStr = isActive ? user.GetRole().ToString() : "Guest";

        var dto = new AuthUserDto
        {
            Id = user.GetUserId(),
            Name = user.GetName(),
            Role = roleStr,
            IsActive = isActive,
            Locale = null
        };
        return AuthResult<AuthUserDto>.Ok(dto);
    }
    
    /// <summary>
    /// Create a new application user in Pending/Inactive state. This is called by the frontend
    /// </summary>
    /// <param name="req">
    /// The user creation request DTO containing UserId (optional), Name, and Email (required).
    /// </param>
    /// <returns>
    /// An AuthResult containing the created AuthUserDto on success, or an error status on failure.
    /// </returns>
    public async Task<AuthResult<AuthUserDto>> CreateUserAsync(CreateUserRequestDto? req)
    {
        if (req == null || string.IsNullOrWhiteSpace(req.Email))
            return AuthResult<AuthUserDto>.BadRequest(new { Errors = new[] { "Missing required fields: Email is required" } });

        var emailNormalized = req.Email.Trim().ToLowerInvariant();
        if (string.IsNullOrWhiteSpace(emailNormalized))
            return AuthResult<AuthUserDto>.BadRequest(new { Errors = new[] { "Missing required fields: Email is required" } });

        var userId = string.IsNullOrWhiteSpace(req.UserId) ? Guid.NewGuid().ToString() : req.UserId;

        var existingByUserId = await _userRepository.GetByUserIdAsync(userId);
        if (existingByUserId != null)
            return AuthResult<AuthUserDto>.Conflict(new { Message = "A user with this user id already exists." });

        var existingByEmail = await _userRepository.GetByEmailAsync(emailNormalized);
        if (existingByEmail != null)
            return AuthResult<AuthUserDto>.Conflict(new { Message = "A user with this email already exists." });

        var newUser = new Domain.Model.User.Entities.User(userId, req.Name, emailNormalized, Role.Pending);
        var created = await _userRepository.AddAsync(newUser);

        var dto = new AuthUserDto
        {
            Id = created?.GetUserId() ?? string.Empty,
            Name = created?.GetName() ?? string.Empty,
            Role = created?.GetRole().ToString() ?? "Pending",
            IsActive = false
        };
        return AuthResult<AuthUserDto>.Ok(dto);
    }
    
    /// <summary>
    /// Retrieves all users from the repository and maps them to UserDto objects.
    /// </summary>
    /// <returns>
    /// A collection of UserDto representing all users.
    /// </returns>
    public async Task<IEnumerable<UserDto>> GetAllUsersAsync()
    {
        var users = await _userRepository.GetAllAsync();

        return users.Select(u => new UserDto
        {
            UserId = u.GetUserId(),
            Email = u.GetEmail(),
            Name = u.GetName(),
            Role = u.GetRole().ToString(),
            Status = u.GetStatus().ToString(),
            IsActive = u.GetStatus() == Status.Active,
            Picture = u.GetPictureOptOut() ? null : u.GetPictureUrl(),
            PictureOptOut = u.GetPictureOptOut()
        });
    }


    /// <summary>
    /// Adds a role to an existing user
    /// </summary>
    /// <param name="userId">
    /// The ID of the user to whom the role will be added.
    /// </param>
    /// <param name="role">
    /// The role to be added to the user.
    /// </param>
    /// <returns>
    /// True if the role was successfully added; otherwise, false.
    /// </returns>
    public async Task<bool> AddRoleToUserAsync(string userId, string role)
    {
        if (string.IsNullOrWhiteSpace(userId) || string.IsNullOrWhiteSpace(role))
        {
            return false;
        }

        var user = await _userRepository.GetByUserIdAsync(userId);
        if (user == null)
        {
            return false;
        }

        if (!Enum.TryParse<Role>(role, true, out var parsedRole))
        {
            return false;
        }

        var result = await _userRepository.AddRoleAsync(userId, parsedRole);
        return result != null;
    }

    /// <summary>
    /// Retrieves a user by their user ID and maps it to a UserDto.
    /// </summary>
    /// <param name="userId">
    /// The ID of the user to retrieve.
    /// </param>
    /// <returns>
    /// The UserDto if found; otherwise, null.
    /// </returns>
    public async Task<UserDto?> GetUserByIdAsync(string userId)
    {
        var user = await _userRepository.GetByUserIdAsync(userId);
        if (user == null)
            return null;
        return new UserDto
        {
            UserId = user.GetUserId(),
            Email = user.GetEmail(),
            Name = user.GetName(),
            Role = user.GetRole().ToString(),
            Status = user.GetStatus().ToString(),
            IsActive = user.GetStatus() == Status.Active,
            Picture = user.GetPictureOptOut() ? null : user.GetPictureUrl(),
            PictureOptOut = user.GetPictureOptOut()
        };
    }

    /// <summary>
    /// Activates a user by setting their status to Active.
    /// </summary>
    /// <param name="userId">
    /// The ID of the user to activate.
    /// </param>
    /// <returns>
    /// True if the user was successfully activated; otherwise, false.
    /// </returns>
    public async Task<bool> ActivateUserAsync(string userId)
    {
        if (string.IsNullOrWhiteSpace(userId)) return false;
        var existing = await _userRepository.GetByUserIdAsync(userId);
        if (existing == null) return false;
        if (existing.GetStatus() == Status.Active) return true;

        var updated = await _userRepository.UpdateStatusAsync(userId, Status.Active);
        return updated != null;
    }
    
    /// <summary>
    /// Updates the name of a user and the corresponding entity based on their role.
    /// </summary>
    /// <param name="userId">
    /// The ID of the user to update.
    /// </param>
    /// <param name="newName">
    /// The new name to set for the user.
    /// </param>
    /// <returns>
    /// True if the user's name was successfully updated; otherwise, false.
    /// </returns>
    public async Task<bool> UpdateUserNameAsync(string userId, string newName)
    {
        if (string.IsNullOrWhiteSpace(userId) || string.IsNullOrWhiteSpace(newName)) return false;
        var existing = await _userRepository.GetByUserIdAsync(userId);
        if (existing == null) return false;

        
        if (existing.Role.Equals(Role.PortAuthority) || existing.Role.Equals(Role.Admin))
        {
            await _portAuthorityOfficerRepository.UpdateNameAsync(userId, newName);
        }
        else if (existing.Role.Equals(Role.ShippingAgentRepresentative) || existing.Role.Equals(Role.Admin))
        {
            await _shippingAgentRepresentativeRepository.UpdateNameAsync(userId, newName);
        }

        var updated = await _userRepository.UpdateNameAsync(userId, newName);
        return updated;
    }
    
    /// <summary>
    /// Deletes a user and the corresponding entity based on their role.
    /// </summary>
    /// <param name="userId">
    /// The ID of the user to delete.
    /// </param>
    /// <returns>
    /// True if the user was successfully deleted; otherwise, false.
    /// </returns>
    public async Task<bool> DeleteUserAsync(string userId)
    {
        if (string.IsNullOrWhiteSpace(userId)) return false;
        var existing = await _userRepository.GetByUserIdAsync(userId);
        if (existing == null) return false;

        
        if (existing.Role.Equals(Role.PortAuthority) || existing.Role.Equals(Role.Admin))
        {
            await _portAuthorityOfficerRepository.DeleteAsync(userId);
        }
        else if (existing.Role.Equals(Role.ShippingAgentRepresentative) || existing.Role.Equals(Role.Admin))
        {
            await _shippingAgentRepresentativeRepository.DeleteAsync(userId);
        }
        
        var deleted = await _userRepository.DeleteAsync(userId);
        return deleted;
    }

    /// <summary>
    /// Deletes a user's profile picture by setting it to null.
    /// </summary>
    /// <param name="userId">
    /// The ID of the user whose profile picture will be deleted.
    /// </param>
    /// <returns>
    /// True if the profile picture was successfully deleted; otherwise, false.
    /// </returns>
    public async Task<bool> DeleteUserProfilePictureAsync(string userId)
    {
        if (string.IsNullOrWhiteSpace(userId)) return false;
        var existing = await _userRepository.GetByUserIdAsync(userId);
        if (existing == null) return false;

        // Remove picture and set opt-out so we don't fetch it automatically again
        var updatedPicture = await _userRepository.UpdatePictureAsync(userId, null);
        var updatedOptOut = await _userRepository.UpdatePictureOptOutAsync(userId, true);
        return updatedPicture != null && updatedOptOut != null;
    }
    
    /// <summary>
    /// Deletes a user's name by setting it to an empty string.
    /// </summary>
    /// <param name="userId">
    /// The ID of the user whose name will be deleted.
    /// </param>
    /// <returns>
    /// True if the name was successfully deleted; otherwise, false.
    /// </returns>
    public async Task<bool> DeleteUserNameAsync(string userId)
    {
        if (string.IsNullOrWhiteSpace(userId)) return false;
        var existing = await _userRepository.GetByUserIdAsync(userId);
        if (existing == null) return false;

        var updated = await _userRepository.UpdateNameAsync(userId, string.Empty);
        return updated;
    }
}