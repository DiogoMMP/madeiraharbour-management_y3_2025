namespace DataModel.DTO;

/// <summary>
/// Data Transfer Object representing a collection of timestamps.
/// </summary>
public class TimestampDTO
{
    /// <summary>
    /// List of timestamps.
    /// </summary>
    public List<string> Timestamps { get; set; } = new List<string>();
    
    /// <summary>
    /// Parameterless constructor for serialization/deserialization
    /// </summary>
    public TimestampDTO() { }
    
    /// <summary>
    /// Constructor to initialize properties
    /// </summary>
    /// <param name="timestamps">
    /// List of timestamps to initialize the DTO with.
    /// </param>
    public TimestampDTO(List<string> timestamps)
    {
        Timestamps = timestamps;
    }
}