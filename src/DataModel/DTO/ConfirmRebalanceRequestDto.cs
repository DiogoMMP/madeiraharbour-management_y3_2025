namespace DataModel.DTO;

public class ConfirmRebalanceRequestDto
{
    public string OfficerId { get; set; } = string.Empty;
    public List<ReassignmentItemDto> Reassignments { get; set; } = new();
}

public class ReassignmentItemDto
{
    public string VesselImo { get; set; } = string.Empty;
    public string NewDockId { get; set; } = string.Empty;
}