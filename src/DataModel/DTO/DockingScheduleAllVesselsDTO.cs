namespace DataModel.DTO;

public class DockingScheduleAllVesselsDTO
{
    
    /// <summary>
    /// The docking schedule dto list containing the output of all vessels.
    /// </summary>
    public List<DockingScheduleDTO> DockingSchedule { get; set; }
    
    
    /// <summary>
    /// When producing a list of DockingScheduleDTO items the scheduler may populate this with the total delay across all vessels.
    /// </summary>
    public int TotalDelayHours {get; set;}
    
    /// <summary>
    /// Time taken by the scheduler to generate the solution (seconds). Null if not set.
    /// </summary>
    public double? ScheduleGenerationTimeSeconds { get; set; }
    
    /// <summary>
    /// Assigned dock identifier for this vessel (populated by scheduler).
    /// </summary>
    public string AssignedDockId { get; set; }

    /// <summary>
    /// List of assigned staff identifiers for this vessel (populated by scheduler).
    /// </summary>
    public List<string> AssignedStaffIds { get; set; }

    /// <summary>
    /// List of assigned crane identifiers for this vessel (populated by scheduler).
    /// </summary>
    public List<string> AssignedCraneIds { get; set; }


    public DockingScheduleAllVesselsDTO()
    {
        DockingSchedule = new List<DockingScheduleDTO>();
        TotalDelayHours = 0;
        ScheduleGenerationTimeSeconds = 0;
        AssignedDockId = string.Empty;
        AssignedStaffIds = new List<string>();
        AssignedCraneIds = new List<string>();
    }

    public DockingScheduleAllVesselsDTO(List<DockingScheduleDTO> dockingSchedule, int totalDelayHours,
        double scheduleGenerationTimeSeconds, string assignedDockId, List<string> assignedStaffIds,
        List<string> assignedCraneIds)
    {
        DockingSchedule = dockingSchedule;
        TotalDelayHours = totalDelayHours;
        ScheduleGenerationTimeSeconds = scheduleGenerationTimeSeconds;
        AssignedDockId = assignedDockId;
        AssignedCraneIds = assignedCraneIds;
        AssignedStaffIds = assignedStaffIds;
    }
}