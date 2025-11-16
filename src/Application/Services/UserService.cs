using DataModel.DTO;
using Domain.Repository;

namespace Application.Services;

public class UserService
{
    private readonly IUserRepository _userRepository;
    
    public UserService(IUserRepository userRepository)
    {
        _userRepository = userRepository;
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

        var isActive = user.GetStatus() == Domain.Model.User.ValueObjects.Status.Active;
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

        var newUser = new Domain.Model.User.Entities.User(userId, req.Name, emailNormalized, Domain.Model.User.ValueObjects.Role.Pending);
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
            IsActive = u.GetStatus() == Domain.Model.User.ValueObjects.Status.Active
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

        // Only allow role assignment if user's current role is "Pending"
        if (!user.GetRole().ToString().Equals("Pending", StringComparison.OrdinalIgnoreCase))
        {
            return false;
        }

        if (!Enum.TryParse<Domain.Model.User.ValueObjects.Role>(role, true, out var parsedRole))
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
            IsActive = user.GetStatus() == Domain.Model.User.ValueObjects.Status.Active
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
        if (existing.GetStatus() == Domain.Model.User.ValueObjects.Status.Active) return true;

        var updated = await _userRepository.UpdateStatusAsync(userId, Domain.Model.User.ValueObjects.Status.Active);
        return updated != null;
    }
}