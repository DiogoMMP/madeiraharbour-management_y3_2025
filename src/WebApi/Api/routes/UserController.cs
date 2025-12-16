using Application.Services;
using DataModel.DTO;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Authorization;

namespace Api.routes;
[Route("api/[controller]")]
[ApiController]
[Authorize]
public class UserController : ControllerBase
{
    private readonly UserService _userService; 

    public UserController(UserService userService)
    {
        _userService = userService;
    }
    
    [Authorize(Roles = "Admin")] // only admin can list users
    [HttpGet]
    public async Task<ActionResult<IEnumerable<UserDto>>> GetAllUsers()
    {
        var users = await _userService.GetAllUsersAsync();
        return Ok(users);
        
    }
    
    /// <summary>
    /// Create a new application user in Pending/Inactive state. Only Admin users can create new users.
    /// After creation, an activation email is automatically sent to the user.
    /// </summary>
    [Authorize(Roles = "Admin")] // Only Admin can create users
    [HttpPost("create-user")]
    public async Task<IActionResult> CreateUser([FromBody] CreateUserRequestDto req)
    {
        var dto = new CreateUserRequestDto { UserId = req.UserId, Name = req.Name, Email = req.Email };
        var result = await _userService.CreateUserAsync(dto);

        if (result.Status == AuthResultStatus.Ok && result.Payload != null)
        {
            var u = result.Payload;
            var response = new UserResponseDto(u.Id, u.Name, u.Role, u.Locale) { IsActive = u.IsActive };
            return Created($"/api/me", response);
        }

        return result.Status switch
        {
            AuthResultStatus.Conflict => Conflict(result.Extra),
            _ => BadRequest(result.Extra)
        };
    }

    /// <summary>
    /// Get a user by its unique identifier.
    /// </summary>
    /// <param name="userId">The user's unique id.</param>
    [Authorize(Roles = "Admin, PortAuthority, ShippingAgentRepresentative, LogisticsOperator")]
    [HttpGet("{userId}")]
    public async Task<ActionResult<UserDto>> GetUserById(string userId)
    {
        var user = await _userService.GetUserByIdAsync(userId);
        if (user == null)
        {
            return NotFound();
        }
        return Ok(user);
    }

    /// <summary>
    /// Adds a role to an existing user
    /// </summary>
    /// <param name="userId">
    /// The ID of the user to whom the role will be added
    /// </param>
    /// <param name="role">
    /// The role to be added to the user
    /// </param>
    /// <returns>
    /// The updated UserDto if successful, otherwise NotFound if the user does not exist
    /// </returns>
    [Authorize(Roles = "Admin")] // admin only
    [HttpPut("{userId}/add-role")]
    public async Task<ActionResult<UserDto>> AddRoleToUser(string userId, [FromBody] string role)
    {
        var result = await _userService.AddRoleToUserAsync(userId, role);
        if (result == false )
        {
            return BadRequest("Failed to add role to user.");
        }
        var updatedUser = await _userService.GetUserByIdAsync(userId);
        if (updatedUser == null)
        {
            return NotFound("User not found.");
        }

        return Ok(updatedUser);
    }
    
    [Authorize(Roles = "Admin")] // admin only
    [HttpPut("{userId}/activate")]
    public async Task<IActionResult> ActivateUser(string userId)
    {
        var ok = await _userService.ActivateUserAsync(userId);
        if (!ok) return NotFound(new { Message = "User not found or could not be activated." });
        return Ok(new { Message = "User activated." });
    }
    
    [Authorize(Roles = "Admin, PortAuthority, ShippingAgentRepresentative, LogisticsOperator")]
    [HttpPut("{userId}")]
    public async Task<IActionResult> UpdateName(string userId, [FromBody] string newName)
    {
        var ok = await _userService.UpdateUserNameAsync(userId, newName);
        if (!ok) return NotFound(new { Message = "User not found or name could not be updated." });
        return Ok(new { Message = "User name updated." });
    }

    [Authorize(Roles = "Admin, PortAuthority, ShippingAgentRepresentative, LogisticsOperator")]
    [HttpDelete("{userId}")]
    public async Task<IActionResult> DeleteUser(string userId)
    {
        var ok = await _userService.DeleteUserAsync(userId);
        if (!ok) return NotFound(new { Message = "User not found or could not be deleted." });
        return Ok(new { Message = "User deleted." });
    }
    
    [Authorize(Roles = "Admin, PortAuthority, ShippingAgentRepresentative, LogisticsOperator")]
    [HttpDelete("{userId}/picture")]
    public async Task<IActionResult> DeleteUserProfilePicture(string userId)
    {
        var ok = await _userService.DeleteUserProfilePictureAsync(userId);
        if (!ok) return NotFound(new { Message = "User not found or profile picture could not be deleted." });
        return Ok(new { Message = "User profile picture deleted." });
    }

    [Authorize(Roles = "Admin, PortAuthority, ShippingAgentRepresentative, LogisticsOperator")]
    [HttpDelete("{userId}/name")]
    public async Task<IActionResult> DeleteUserName(string userId)
    {
        var ok = await _userService.DeleteUserNameAsync(userId);
        if (!ok) return NotFound(new { Message = "User not found or name could not be deleted." });
        return Ok(new { Message = "User name deleted." });
    }
}