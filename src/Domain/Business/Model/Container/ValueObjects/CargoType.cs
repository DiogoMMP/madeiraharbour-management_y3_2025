namespace Domain.Model.Container.ValueObjects
{
    /// <summary>
    /// Enum representing the type of cargo in a container.
    /// </summary>
    public enum CargoType
    {
        Regular = 1,          // General consumer products, electronics, etc.
        Dangerous = 2,        // HAZMAT - requires crew safety officers
        Refrigerated = 3,     // Reefers - refrigerated goods
        Oversized = 4         // Oversized industrial equipment
    }
}
