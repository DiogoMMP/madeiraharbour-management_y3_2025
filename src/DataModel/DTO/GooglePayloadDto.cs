namespace DataModel.DTO;

/// <summary>
/// Minimal payload information from an external identity provider after token validation.
/// </summary>
public class GooglePayloadDto
{
    public string Email { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public string Subject { get; set; } = string.Empty;
    public bool EmailVerified { get; set; }
    public string? Locale { get; set; }
    // URL to profile picture provided by the external identity provider (e.g., Google)
    public string? Picture { get; set; }
}