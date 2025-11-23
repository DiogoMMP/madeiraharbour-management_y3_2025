
namespace DataModel.DTO;

public class CraneAssignmentDto
{
    public string CraneId { get; set; }
    public string VesselImo { get; set; }

    public int AssignedStartHour { get; set; }
    public int AssignedEndHour { get; set; }

    public int UnloadStartHour { get; set; }
    public int UnloadEndHour { get; set; }
    public int LoadStartHour { get; set; }
    public int LoadEndHour { get; set; }

    public int DelayHours { get; set; }

    public CraneAssignmentDto()
    {
        CraneId = string.Empty;
        VesselImo = string.Empty;
        AssignedStartHour = 0;
        AssignedEndHour = 0;
        UnloadStartHour = 0;
        UnloadEndHour = 0;
        LoadStartHour = 0;
        LoadEndHour = 0;
        DelayHours = 0;
    }
}
// ...existing code...
