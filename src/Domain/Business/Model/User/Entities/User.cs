namespace Domain.Model.User.Entities
{
    /// <summary>
    /// Represents an application user.
    /// </summary>
    public class User
    {
        // For persistence only
        public long Id { get; set; }

        /// <summary>
        /// Business identifier (string) for the user (e.g., "u1234").
        /// </summary>
        public string UserId { get; private set; } = string.Empty;

        /// <summary>
        /// Display name
        /// </summary>
        public string Name { get; private set; } = string.Empty;

        /// <summary>
        /// Email address
        /// </summary>
        public string Email { get; private set; } = string.Empty;

        /// <summary>
        /// Role assigned to the user (enum)
        /// </summary>
        public ValueObjects.Role Role { get; private set; } = ValueObjects.Role.Guest;

        /// <summary>
        /// Status of the user account (Active/Inactive). Defaults to Inactive until activated by an admin.
        /// </summary>
        public ValueObjects.Status Status { get; private set; } = ValueObjects.Status.Inactive;

        /// <summary>
        /// Profile picture URL (optional)
        /// </summary>
        public string? PictureUrl { get; private set; }

        /// <summary>
        /// If true, the user has opted out of automatic external picture fetching (e.g., from Google).
        /// </summary>
        public bool PictureOptOut { get; private set; } = false;

        // Empty ctor for EF
        private User() { }

        public User(string userId, string name, string email, ValueObjects.Role role = ValueObjects.Role.Guest, ValueObjects.Status status = ValueObjects.Status.Inactive, string? pictureUrl = null, bool pictureOptOut = false)
        {
            if (string.IsNullOrWhiteSpace(userId)) throw new System.ArgumentNullException(nameof(userId));
            UserId = userId;
            Name = name ?? string.Empty;
            Email = email ?? string.Empty;
            Role = role;
            Status = status;
            PictureUrl = pictureUrl;
            PictureOptOut = pictureOptOut;
        }

        public string GetUserId() => UserId;
        public string GetName() => Name;
        public string GetEmail() => Email;
        public ValueObjects.Role GetRole() => Role;
        public ValueObjects.Status GetStatus() => Status;
        public string? GetPictureUrl() => PictureUrl;
        public bool GetPictureOptOut() => PictureOptOut;
    }
}
