using System.Globalization;
using System.Text.RegularExpressions;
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
        Reason = NormalizeReason(status, reason);
    }

    /// <summary>
    /// Constructs a new Decision instance with an explicit timestamp.
    /// </summary>
    public Decision(PortAuthorityOfficerId officerId, DateTimeOffset timestamp, VVNStatus status, Reason? reason)
    {
        OfficerId = officerId;
        Timestamp = timestamp;
        Status = status;
        Reason = NormalizeReason(status, reason);
    }
    
    private static readonly Regex ParseRegex = new Regex(@"OfficerId:\s*(?<off>[^,]+),\s*Timestamp:\s*(?<ts>[^,]+),\s*Status:\s*(?<st>[^,]+)(?:[ ,]+Reason:\s*(?<re>.*))?", RegexOptions.Compiled | RegexOptions.CultureInvariant);
    public const string CanonicalFormat = "OfficerId: {0}, Timestamp: {1}, Status: {2}{3}"; // {3} -> optional ', Reason: X'

    /// <summary>
    /// Returns a string representation of the Decision.
    /// Timestamp is formatted using the round-trip ISO 8601 format ("o").
    /// </summary>
    public override string ToString()
    {
        string reasonText = Reason != null ? ", Reason: " + Reason : string.Empty;
        // Format up to seconds and include offset (e.g., 2025-11-08T17:24:19+00:00)
        var ts = Timestamp.ToString("yyyy-MM-dd'T'HH:mm:sszzz", CultureInfo.InvariantCulture);
        return string.Format(CultureInfo.InvariantCulture, CanonicalFormat, OfficerId, ts, Status, reasonText);
    }

    public static bool TryParse(string text, out Decision? decision) {
        decision = null;
        if (string.IsNullOrWhiteSpace(text)) return false;
        var m = ParseRegex.Match(text);
        if (!m.Success) return false;
        try {
            var offText = m.Groups["off"].Value.Trim();
            var tsText = m.Groups["ts"].Value.Trim();
            var stText = m.Groups["st"].Value.Trim();
            var reText = m.Groups["re"].Success ? m.Groups["re"].Value.Trim() : null;
            var officerId = new PortAuthorityOfficerId(offText);
            if (!DateTimeOffset.TryParse(tsText, null, DateTimeStyles.AssumeUniversal | DateTimeStyles.AdjustToUniversal, out var ts))
                ts = DateTimeOffset.UtcNow;
            if (!Enum.TryParse<VVNStatus>(stText, true, out var status)) return false;
            Reason? reason = null;
            if (!string.IsNullOrWhiteSpace(reText)) {
                var r = new Reason(reText);
                if (!string.IsNullOrWhiteSpace(r.ToString())) reason = r; // only keep if valid
            }
            decision = new Decision(officerId, ts, status, reason);
            return true;
        } catch { return false; }
    }
    public static Decision Parse(string text) => TryParse(text, out var d) ? d! : throw new FormatException($"Invalid decision format: '{text}'");

    // Provide read-only accessors so callers don’t need to parse the string output
    public PortAuthorityOfficerId GetOfficerId() => OfficerId;
    public DateTimeOffset GetTimestamp() => Timestamp;
    public VVNStatus GetStatus() => Status;
    public Reason? GetReason() => Reason;

    private static Reason? NormalizeReason(VVNStatus status, Reason? reason)
    {
        if (status == VVNStatus.Rejected && reason == null)
        {
            return new Reason("Rejected (reason not provided).");
        }
        return reason; // Approved/in-progress may legitimately have null reason
    }
}