namespace Domain.Model.StorageArea.Entities;

/// <summary>
/// Represents a storage area in the system.
/// </summary>
public class StorageArea
{
    /// <summary>
    /// Unique identifier for the storage area.
    /// </summary>
    public long Id { get; set; }

    /// <summary>
    /// Name of the storage area.
    /// </summary>
    public string Name { get; set; } = string.Empty;

    /// <summary>
    /// Capacity of the storage area.
    /// </summary>
    public int Capacity { get; set; }

    /// <summary>
    /// Default constructor for ORM tools.
    /// </summary>
    public StorageArea()
    {
    }

    /// <summary>
    /// Constructor to initialize a storage area with required properties.
    /// </summary>
    /// <param name="id">Unique identifier.</param>
    /// <param name="name">Name of the storage area.</param>
    /// <param name="capacity">Capacity of the storage area.</param>
    public StorageArea(long id, string name, int capacity)
    {
        Id = id;
        Name = name;
        Capacity = capacity;
    }
}
