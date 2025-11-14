namespace DataModel.DTO;

public class UserDto
{
    public string UserId { get; set; } = string.Empty;
    public string Email { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public string Role { get; set; } = "guest";
    public bool IsActive { get; set; }
    public string Status { get; set; } = "inactive";
}