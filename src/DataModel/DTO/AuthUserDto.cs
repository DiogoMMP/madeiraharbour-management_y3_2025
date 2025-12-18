namespace DataModel.DTO;

/// <summary>
/// Simple DTO representing a user returned by auth flows.
/// </summary>
public class AuthUserDto
{
    public string Id { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public string Role { get; set; } = "guest";
    public bool IsActive { get; set; }
    public string? Locale { get; set; }
    // Profile picture URL (optional)
    public string? Picture { get; set; }
}