using System.Collections.Generic;

namespace DataModel.DTO;

public class DockingScheduleTripletDto
{
    public string VesselImo { get; set; } = string.Empty;
    public int InUnload { get; set; }
    public int EndLoad { get; set; }
    public int EstimatedDeparture { get; set; }
    public int UnloadHours { get; set; }
    public int LoadHours { get; set; }
}

public class DockingScheduleResultDto
{
    public bool Success { get; set; }
    public string Message { get; set; } = string.Empty;

    // Simple schedule representation returned by the API (list of input DTOs ordered)
    public IEnumerable<DockingScheduleDTO> Schedules { get; set; } = new List<DockingScheduleDTO>();

    // Detailed triplets (vessel, in unload, end load)
    public List<DockingScheduleTripletDto> SequenceTriplets { get; set; } = new List<DockingScheduleTripletDto>();

    public int TotalDelay { get; set; }
}
