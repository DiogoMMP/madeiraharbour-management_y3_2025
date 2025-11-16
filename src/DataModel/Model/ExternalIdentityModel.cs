namespace DataModel.Model
{
    public class ExternalIdentityModel
    {
        public long Id { get; set; }
        public string Provider { get; set; } = string.Empty;
        public string ProviderId { get; set; } = string.Empty; // provider's stable user id (e.g., Google `sub`)
        public string UserId { get; set; } = string.Empty; // application User.UserId
    }
}

