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

    // Added: which dock and resources were used for this run
    public string? AssignedDockId { get; set; }
    public List<string> AssignedStaffIds { get; set; }
    public List<string> AssignedCraneIds { get; set; }
    // Per-crane usage and timelines
    public List<CraneUsageDto> CraneUsages { get; set; }
    // Sum of worked hours across all cranes in the response
    public int TotalCraneWorkedHours { get; set; }

    public MultiCraneScheduleResponseDto()
    {
        Success = false;
        Message = null;
        Assignments = new List<CraneAssignmentDto>();
        OrderedSchedule = new List<DockingScheduleDTO>();
        TotalDelayHours = 0;
        AssignedDockId = null;
        AssignedStaffIds = new List<string>();
        AssignedCraneIds = new List<string>();
        CraneUsages = new List<CraneUsageDto>();
        TotalCraneWorkedHours = 0;
    }
}
