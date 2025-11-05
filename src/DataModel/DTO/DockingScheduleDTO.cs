
namespace DataModel.DTO;

public class DockingScheduleDTO
{
    // Vessel identifier (can be numeric or string)
    public string VesselIMO { get; set; }

    /// <summary>
    /// Requested arrival hour (absolute hour on the scheduling timeline).
    /// </summary>
    public int RequestedArrivalHour { get; set; }

    /// <summary>
    /// Optional latest allowed departure hour (absolute hour). When provided the scheduler will use this as the Prolog DepartureTime.
    /// If omitted the scheduler computes a reasonable default (arrival + unload + load + buffer in hours).
    /// </summary>
    public int LatestDepartureHour { get; set; }

    /// <summary>
    /// Estimated unload duration in hours (optional). If not provided scheduler will use an internal heuristic.
    /// </summary>
    public int UnloadHours { get; set; }

    /// <summary>
    /// Estimated load duration in hours (optional). If not provided scheduler will use an internal heuristic.
    /// </summary>
    public int LoadHours { get; set; }

    /// <summary>
    /// Optional preferred dock id (e.g. "D00001"). If omitted the scheduler will pick a compatible dock.
    /// </summary>
    public string? PreferredDockId { get; set; }

    public DockingScheduleDTO()
    {
        VesselIMO = string.Empty;
        RequestedArrivalHour = 0;
        LatestDepartureHour = 0;
        UnloadHours = 0;
        LoadHours = 0;
        PreferredDockId = null;
    }
    
    public DockingScheduleDTO(string vesselIMO, int requestedArrivalHour, int latestDepartureHour,
        int unloadHours, int loadHours, string preferredDockId)
    {
        VesselIMO = vesselIMO;
        RequestedArrivalHour = requestedArrivalHour;
        LatestDepartureHour = latestDepartureHour;
        UnloadHours = unloadHours;
        LoadHours = loadHours;
        PreferredDockId = preferredDockId;
    }
}