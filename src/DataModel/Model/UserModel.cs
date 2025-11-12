namespace DataModel.Model
{
    public class UserModel
    {
        public long Id { get; set; }
        public string UserId { get; set; } = string.Empty;
        public string Name { get; set; } = string.Empty;
        public string Email { get; set; } = string.Empty;
        public string? ExternalAuthId { get; set; }
        public string Role { get; set; } = "Guest";
        public string Status { get; set; } = "Inactive";
    }
}
