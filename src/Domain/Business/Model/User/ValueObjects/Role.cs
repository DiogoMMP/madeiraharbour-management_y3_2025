namespace Domain.Model.User.ValueObjects
{
    /// <summary>
    /// Enumerated roles for application users.
    /// </summary>
    public enum Role
    {
        Guest,
        Pending,
        Admin,
        LogisticsOperator,
        PortAuthority,
        ShippingAgentRepresentative
    }   
}
