namespace Domain.Model.User.ValueObjects
{
    /// <summary>
    /// Enumerated roles for application users.
    /// </summary>
    public enum Role
    {
        Guest,
        Pending,
        User,
        Admin,
        LogisticsOperator
    }
}
