namespace DataModel.DTO;

public class UserResponseDto
{
    public string Id { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public string Role { get; set; } = "guest";
    public bool IsActive { get; set; } = false;
    public string? Locale { get; set; }
    // Profile picture URL
    public string? Picture { get; set; }

    public UserResponseDto(string id, string name, string role, string? locale)
    {
        Id = id;
        Name = name;
        Role = role;
        Locale = locale;
        IsActive = false;
    }
}