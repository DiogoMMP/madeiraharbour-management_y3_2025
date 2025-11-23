
namespace DataModel.DTO;

public class CraneDto
{
    public string CraneId { get; set; }
    /// <summary>
    /// Hour (integer) when the crane becomes available (inclusive). Default 0.
    /// </summary>
    public int AvailableFromHour { get; set; }

    /// <summary>
    /// Optional hour when the crane is no longer available (exclusive). Null means no explicit end.
    /// </summary>
    public int? AvailableUntilHour { get; set; }

    /// <summary>
    /// How many concurrent jobs this crane can handle (usually 1).
    /// </summary>
    public int MaxConcurrentJobs { get; set; }

    public CraneDto()
    {
        CraneId = string.Empty;
        AvailableFromHour = 0;
        AvailableUntilHour = null;
        MaxConcurrentJobs = 1;
    }
}
// ...existing code...
