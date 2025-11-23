namespace DataModel.DTO;

/// <summary>
/// DTO that groups a dock identifier with the list of Vessel Visit Notifications (VVNs)
/// assigned/related to that dock.
/// </summary>
public class DockVvnsGroupDTO
{
    public string DockId { get; set; } = string.Empty;

    public IEnumerable<VesselVisitNotificationDTO> Vvns { get; set; } = new List<VesselVisitNotificationDTO>();

    public DockVvnsGroupDTO()
    {
    }

    public DockVvnsGroupDTO(string dockId, IEnumerable<VesselVisitNotificationDTO> vvns)
    {
        DockId = dockId;
        Vvns = vvns;
    }
}
