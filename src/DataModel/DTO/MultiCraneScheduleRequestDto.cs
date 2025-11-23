
namespace DataModel.DTO;

public class MultiCraneScheduleRequestDto
{
    /// <summary>
    /// List of vessels to schedule (use DockingScheduleDTO to describe each vessel).
    /// </summary>
    public List<DockingScheduleDTO> Vessels { get; set; }

    /// <summary>
    /// Simple number of available cranes. If Cranes is provided it will be preferred.
    /// </summary>
    public int? CraneCount { get; set; }

    /// <summary>
    /// Optional detailed crane list with availability windows.
    /// </summary>
    public List<CraneDto>? Cranes { get; set; }

    /// <summary>
    /// Number of staff available (simple scalar). If detailed staff availability is required future enhancements may replace this with a timeseries.
    /// </summary>
    public int AvailableStaffCount { get; set; }

    /// <summary>
    /// Desired scheduling horizon in hours (optional). If null the scheduler will infer from vessel times.
    /// </summary>
    public int? MaxHorizonHours { get; set; }

    public MultiCraneScheduleRequestDto()
    {
        Vessels = new List<DockingScheduleDTO>();
        CraneCount = null;
        Cranes = null;
        AvailableStaffCount = 0;
        MaxHorizonHours = null;
    }
}
// ...existing code...
