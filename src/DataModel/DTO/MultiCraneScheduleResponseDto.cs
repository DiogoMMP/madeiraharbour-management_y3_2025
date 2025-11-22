// ...existing code...
using System.Collections.Generic;

namespace DataModel.DTO;

public class MultiCraneScheduleResponseDto
{
    public bool Success { get; set; }
    public string? Message { get; set; }

    public List<CraneAssignmentDto> Assignments { get; set; }

    /// <summary>
    /// Ordered schedule view (vessels in sequence) - optional.
    /// </summary>
    public List<DockingScheduleDTO> OrderedSchedule { get; set; }

    public int TotalDelayHours { get; set; }

    public MultiCraneScheduleResponseDto()
    {
        Success = false;
        Message = null;
        Assignments = new List<CraneAssignmentDto>();
        OrderedSchedule = new List<DockingScheduleDTO>();
        TotalDelayHours = 0;
    }
}
// ...existing code...
