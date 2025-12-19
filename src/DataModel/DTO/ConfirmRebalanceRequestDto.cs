namespace DataModel.DTO;

public class ConfirmRebalanceRequestDto
{
    public string OfficerId { get; set; } = string.Empty;
    public List<ReassignmentItemDto> Reassignments { get; set; } = new();
}

public class ReassignmentItemDto
{
    // The id of the Vessel Visit Notification to be reassigned
    public string VesselVisitNotificationId { get; set; } = string.Empty;

    // New dock identifier where the VVN should be assigned
    public string NewDockId { get; set; } = string.Empty;
}