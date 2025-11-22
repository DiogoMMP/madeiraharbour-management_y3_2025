using System.Collections.Generic;

namespace DataModel.DTO;

public class DockingScheduleDTO
{
    // Vessel identifier (can be numeric or string)
    public string VesselImo { get; set; }

    /// <summary>
    /// Estimated unload duration in hours (optional). If not provided scheduler will use an internal heuristic.
    /// </summary>
    public int UnloadHours { get; set; }

    /// <summary>
    /// Estimated load duration in hours (optional). If not provided scheduler will use an internal heuristic.
    /// </summary>
    public int LoadHours { get; set; }
    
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

    /// <summary>
    /// Expected (planned) arrival hour (TIn).
    /// </summary>
    public int ExpectedArrivalHour { get; set; }

    /// <summary>
    /// Actual arrival hour (TInActual) after scheduling/adjustments.
    /// </summary>
    public int ActualArrivalHour { get; set; }

    /// <summary>
    /// Expected (planned) departure hour (Tout).
    /// </summary>
    public int ExpectedDepartureHour { get; set; }

    /// <summary>
    /// Actual departure hour (ToutActual) after scheduling/adjustments.
    /// </summary>
    public int ActualDepartureHour { get; set; }

    /// <summary>
    /// Per-vessel delay in hours (computed as difference between planned and actual where applicable).
    /// </summary>
    public int DelayHours { get; set; }

    /// <summary>
    /// Order in the final sequence (1-based). Useful to sort the vessels in output.
    /// </summary>
    public int SequenceOrder { get; set; }

    public DockingScheduleDTO()
    {
        VesselImo = string.Empty;
        UnloadHours = 0;
        LoadHours = 0;
        AssignedDockId = string.Empty;
        AssignedStaffIds = new List<string>();
        AssignedCraneIds = new List<string>();
        ExpectedArrivalHour = 0;
        ActualArrivalHour = 0;
        ExpectedDepartureHour = 0;
        ActualDepartureHour = 0;
        DelayHours = 0;
        SequenceOrder = 0;
        
    }

    public DockingScheduleDTO(string vesselImo, int unloadHours, int loadHours, string assignedDockId,
        List<string> assignedStaffIds, List<string> assignedCraneIds,
        int expectedArrivalHour, int actualArrivalHour, int expectedDepartureHour, int actualDepartureHour,
        int delayHours, int sequenceOrder)
    {
        VesselImo = vesselImo;
        UnloadHours = unloadHours;
        LoadHours = loadHours;
        AssignedDockId = assignedDockId;
        AssignedStaffIds = assignedStaffIds;
        AssignedCraneIds = assignedCraneIds;
        ExpectedArrivalHour = expectedArrivalHour;
        ActualArrivalHour = actualArrivalHour;
        ExpectedDepartureHour = expectedDepartureHour;
        ActualDepartureHour = actualDepartureHour;
        DelayHours = delayHours;
        SequenceOrder = sequenceOrder;
    }
    
}