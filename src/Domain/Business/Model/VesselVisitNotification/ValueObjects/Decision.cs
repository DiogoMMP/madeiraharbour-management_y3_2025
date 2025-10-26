using System.Globalization;
using Domain.Model.PortAuthorityOfficer.ValueObjects;

namespace Domain.Model.VesselVisitNotification.ValueObjects;

/// <summary>
/// Represents a decision made by a Port Authority Officer regarding a Vessel Visit Notification.
/// </summary>
public class Decision
{
    /// <summary>
    /// ID of the Port Authority Officer who made the decision.
    /// </summary>
    private PortAuthorityOfficerId OfficerId { get; }
    
    /// <summary>
    /// Timestamp of when the decision was made.
    /// </summary>
    private DateTimeOffset Timestamp { get; }
    
    /// <summary>
    /// Status of the Vessel Visit Notification after the decision.
    /// </summary>
    private VVNStatus Status { get; }
    
    /// <summary>
    /// Reason for the decision, if applicable.
    /// </summary>
    private Reason? Reason { get; }
    
    /// <summary>
    /// Private parameterless constructor for ORM or serialization purposes.
    /// </summary>
    private Decision()
    {
        // initialize non-nullable properties for ORM/serialization
        OfficerId = null!;
        Timestamp = default;
        Status = default;
        Reason = null;
    }
    
    /// <summary>
    /// Constructs a new Decision instance with current UTC timestamp.
    /// Kept for backward compatibility with existing code that doesn't supply a timestamp.
    /// </summary>
    public Decision(PortAuthorityOfficerId officerId, VVNStatus status, Reason? reason)
    {
        OfficerId = officerId;
        Timestamp = DateTimeOffset.UtcNow;
        Status = status;
        Reason = reason;
    }

    /// <summary>
    /// Constructs a new Decision instance with an explicit timestamp.
    /// </summary>
    public Decision(PortAuthorityOfficerId officerId, DateTimeOffset timestamp, VVNStatus status, Reason? reason)
    {
        OfficerId = officerId;
        Timestamp = timestamp;
        Status = status;
        Reason = reason;
    }
    
    /// <summary>
    /// Returns a string representation of the Decision.
    /// Timestamp is formatted using the round-trip ISO 8601 format ("o").
    /// </summary>
    public override string ToString()
    {
        string reasonText = Reason != null ? $" Reason: {Reason}" : string.Empty;
        return $"OfficerId: {OfficerId}, Timestamp: {Timestamp.ToString("o", CultureInfo.InvariantCulture)}, Status: {Status}{reasonText}";
    }
    
}