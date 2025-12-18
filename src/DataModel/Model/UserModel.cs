namespace DataModel.Model
{
    public class UserModel
    {
        public long Id { get; set; }
        public string UserId { get; set; } = string.Empty;
        public string Name { get; set; } = string.Empty;
        public string Email { get; set; } = string.Empty;
        public string Role { get; set; } = "Guest";
        public string Status { get; set; } = "Inactive";
        // URL to profile picture
        public string? PictureUrl { get; set; }
        // Whether the user opted out of automatic picture fetching from external providers
        public bool PictureOptOut { get; set; } = false;
    }
}
