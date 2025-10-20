namespace Domain.Model.Staff.ValueObjects;

/// <summary>
/// Class representing the status of a staff member.
/// </summary>
public enum StaffMemberStatus
{
    /// <summary>
    /// Staff member is available for assignments.
    /// </summary>
    Available,

    /// <summary>
    /// Staff member is not available for assignments.
    /// </summary>
    Unavailable
}