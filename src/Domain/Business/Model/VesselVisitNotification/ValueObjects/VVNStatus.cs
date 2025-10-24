namespace Domain.Model.VesselVisitNotification.ValueObjects;

/// <summary>
/// Enumeration representing the status of a Vessel Visit Notification (VVN).
/// </summary>
public enum VVNStatus
{
    InProgress,
    Submitted,
    Approved,
    Rejected,
    Withdrawn
}

/// <summary>
/// Extension methods for the VVNStatus enumeration.
/// </summary>
public static class VVNStatusExtensions
{
    /// <summary>
    /// Converts the VVNStatus enum value to a user-friendly display string.
    /// </summary>
    /// <param name="status">
    /// The VVNStatus enum value to convert.
    /// </param>
    /// <returns>
    /// A user-friendly string representation of the VVNStatus.
    /// </returns>
    public static string ToDisplayString(this VVNStatus status) =>
        status switch
        {
            VVNStatus.InProgress => "In progress",
            VVNStatus.Submitted => "Submitted / Awaiting review",
            VVNStatus.Approved => "Approved",
            VVNStatus.Rejected => "Rejected",
            VVNStatus.Withdrawn => "Withdrawn by shipping agent",
            _ => status.ToString()
        };
}
