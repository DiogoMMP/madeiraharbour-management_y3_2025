namespace DataModel.DTO;

public class MultiDockRequestDto
{
    // The pool of vessels to be distributed
    public List<DockingScheduleDTO> Vessels { get; set; } = new();
    
    // The specific configuration of available docks
    public List<DockDefinitionDto> Docks { get; set; } = new();

    // Global GA parameters passed to Prolog
    public int PopSize { get; set; } = 20;
    public int MaxGen { get; set; } = 100;
    public double TimeLimit { get; set; } = 5.0;
}

/// <summary>
/// Defines a dock's available resources for the simulation.
/// </summary>
public class DockDefinitionDto
{
    public string DockId { get; set; } = string.Empty;
    public List<string> CraneIds { get; set; } = new();
    public List<string> StaffIds { get; set; } = new();
}

/// <summary>
/// The result of the multi-dock rebalancing optimization.
/// </summary>
public class MultiDockResponseDto
{
    public bool Success { get; set; }
    public string Message { get; set; } = string.Empty;
    
    // -- Fields similar to MultiCraneScheduleResponseDto --
    public List<CraneAssignmentDto> Assignments { get; set; } = new();
    public List<DockingScheduleDTO> OrderedSchedule { get; set; } = new();
    public List<CraneUsageDto> CraneUsages { get; set; } = new();
    
    // -- Metrics --
    public double TotalComputationTimeSeconds { get; set; }
    public double TotalGlobalDelayHours { get; set; }
    
    // -- Detailed Breakdown (Optional but useful to keep) --
    public List<DockResultDto> DockResults { get; set; } = new();
}

/// <summary>
/// Results specific to a single dock within the global solution.
/// </summary>
public class DockResultDto
{
    public string DockId { get; set; } = string.Empty;
    public string OptimizationMethod { get; set; } = string.Empty; // e.g. BruteForce, Greedy
    public int ActiveResources { get; set; }
    public double UtilizationPercentage { get; set; }
    public double AccumulatedDelay { get; set; }
    
    // Existing DTO reused for timeline visualization
    public List<CraneUsageDto> CraneSchedules { get; set; } = new();
    
    // Vessels that could not be scheduled within 24h for this dock
    public List<string> UnscheduledVessels { get; set; } = new();
}