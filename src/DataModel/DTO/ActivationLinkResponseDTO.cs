namespace DataModel.DTO
{
    /// <summary>
    /// Response DTO for activation link generation.
    /// </summary>
    public class ActivationLinkResponseDto
    {
        /// <summary>
        /// Message to display to the user (e.g., "Aguarde pela confirmação no email").
        /// </summary>
        public string Message { get; set; } = string.Empty;

        /// <summary>
        /// Token expiration timestamp.
        /// </summary>
        public DateTime ExpiresAt { get; set; }

        /// <summary>
        /// Full activation URL (optional, for debug/dev purposes).
        /// </summary>
        public string? ActivationUrl { get; set; }
    }
}

