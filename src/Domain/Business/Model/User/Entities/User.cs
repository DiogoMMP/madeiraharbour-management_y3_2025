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
        /// External auth identifier (Google subject / sub claim)
        /// </summary>
        public string? ExternalAuthId { get; private set; }

        /// <summary>
        /// Role assigned to the user (enum)
        /// </summary>
        public ValueObjects.Role Role { get; private set; } = ValueObjects.Role.Guest;

        /// <summary>
        /// Status of the user account (Active/Inactive). Defaults to Inactive until activated by an admin.
        /// </summary>
        public ValueObjects.Status Status { get; private set; } = ValueObjects.Status.Inactive;

        // Empty ctor for EF
        private User() { }

        public User(string userId, string name, string email, ValueObjects.Role role = ValueObjects.Role.Guest, string? externalAuthId = null, ValueObjects.Status status = ValueObjects.Status.Inactive)
        {
            if (string.IsNullOrWhiteSpace(userId)) throw new System.ArgumentNullException(nameof(userId));
            UserId = userId;
            Name = name ?? string.Empty;
            Email = email ?? string.Empty;
            Role = role;
            ExternalAuthId = externalAuthId;
            Status = status;
        }

        public string GetUserId() => UserId;
        public string GetName() => Name;
        public string GetEmail() => Email;
        public string? GetExternalAuthId() => ExternalAuthId;
        public ValueObjects.Role GetRole() => Role;
        public ValueObjects.Status GetStatus() => Status;
    }
}
