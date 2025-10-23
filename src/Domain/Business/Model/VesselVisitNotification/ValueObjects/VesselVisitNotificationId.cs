using System.Text.RegularExpressions;

namespace Domain.Model.VesselVisitNotification.ValueObjects;

/// <summary>
/// Represents the ID of a Vessel Visit Notification. In the format: {YEAR}-{PORT_CODE}-{SEQUENTIAL_NUMBER} where:
/// YEAR: the calendar year when the visit is first registered (4 digits).
/// PORT_CODE: a short alphanumeric code uniquely identifying the port (e.g., "APRAM").
/// SEQUENTIAL_NUMBER: a zero-padded integer with 6 digits (e.g., 000001) assigned incrementally per port and year.
/// </summary>
public sealed class VesselVisitNotificationId : IEquatable<VesselVisitNotificationId>
{
    /// <summary>
    /// Internal regex: captures year, port and sequence. Port allows letters and digits (3..6 chars).
    /// </summary>
    private static readonly Regex IdRegex = new Regex("^(?<year>\\d{4})-(?<port>[A-Z0-9]{3,6})-(?<seq>\\d{6})$", RegexOptions.Compiled | RegexOptions.CultureInvariant);

    private const string PORT_CODE = "APRAM";
    
    /// <summary>
    /// The canonical string value of the identifier.
    /// </summary>
    public string Value { get; private set; } = null!;

    /// <summary>
    /// Private constructor used internally after validation.
    /// </summary>
    private VesselVisitNotificationId() { }

    /// <summary>
    /// Private constructor that initializes the Value directly (used by factories).
    /// </summary>
    private VesselVisitNotificationId(string value)
    {
        Value = value;
    }

    /// <summary>
    /// Create a new identifier given the current number of existing VVN for the port/year.
    /// </summary>
    /// <param name="existingCount">
    /// Current number of existing VVN entries (e.g. 1 -> next sequence will be 2).
    /// </param>
    public VesselVisitNotificationId(int existingCount) 
    {
        if (existingCount < 0)
            throw new ArgumentException("existingCount must be >= 0", nameof(existingCount));

        int nextSeq = existingCount + 1;
        int year = DateTime.Today.Year;
        var created = Create(year, PORT_CODE, nextSeq);
        Value = created.Value;
    }

    /// <summary>
    /// Create a new identifier from parts. Sequence will be zero-padded to 6 digits.
    /// </summary>
    /// <exception cref="ArgumentException" />
    public static VesselVisitNotificationId Create(int year, string portCode, int sequence)
    {
        if (year < 0 || year > 9999)
            throw new ArgumentException("Year must be between 0 and 9999.", nameof(year));

        if (string.IsNullOrWhiteSpace(portCode))
            throw new ArgumentException("Port code must be provided.", nameof(portCode));

        var port = portCode.Trim().ToUpperInvariant();

        if (port.Length < 3 || port.Length > 6 || !Regex.IsMatch(port, "^[A-Z0-9]+$"))
            throw new ArgumentException("Port code must be 3-6 alphanumeric characters.", nameof(portCode));

        if (sequence < 0 || sequence > 999999)
            throw new ArgumentException("Sequence must be between 0 and 999999.", nameof(sequence));

        string seqStr = sequence.ToString("D6");
        string id = $"{year:0000}-{port}-{seqStr}";

        if (!IdRegex.IsMatch(id))
            throw new ArgumentException("Generated identifier does not match required format.");

        return new VesselVisitNotificationId(id);
    }

    /// <summary>
    /// Attempts to parse the provided string into a <see cref="VesselVisitNotificationId"/>.
    /// Returns true when parsing succeeds.
    /// </summary>
    public static bool TryParse(string value, out VesselVisitNotificationId? id)
    {
        id = null;

        if (string.IsNullOrWhiteSpace(value))
            return false;

        var candidate = value.Trim().ToUpperInvariant();
        var m = IdRegex.Match(candidate);
        if (!m.Success)
            return false;

        // Additional numeric range checks if needed
        if (!int.TryParse(m.Groups["year"].Value, out var year))
            return false;

        if (!int.TryParse(m.Groups["seq"].Value, out var seq))
            return false;

        // Basic checks
        if (year < 0 || year > 9999)
            return false;

        if (seq < 0 || seq > 999999)
            return false;

        id = new VesselVisitNotificationId(candidate);
        return true;
    }

    /// <summary>
    /// Parses the provided string into a <see cref="VesselVisitNotificationId"/> or throws <see cref="FormatException"/> on failure.
    /// </summary>
    public static VesselVisitNotificationId Parse(string value)
    {
        if (TryParse(value, out var id))
            return id!;

        throw new FormatException($"Invalid VesselVisitNotificationId format: '{value}'. Expected format: YYYY-PORT-######.");
    }

    /// <summary>
    /// Create the next identifier given the current number of existing VVN for the port/year.
    /// Sequence will be (existingCount + 1) and the year is taken as the current calendar year.
    /// </summary>
    /// <param name="existingCount">Current number of existing VVN entries (e.g. 1 -> next sequence will be 2).</param>
    /// <param name="portCode">Port code (e.g. "APRAM").</param>
    public static VesselVisitNotificationId CreateNext(int existingCount, string portCode)
    {
        if (existingCount < 0)
            throw new ArgumentException("existingCount must be >= 0", nameof(existingCount));

        int nextSeq = existingCount + 1;
        int year = DateTime.Today.Year;
        return Create(year, portCode, nextSeq);
    }

    /// <summary>
    /// Create the next identifier given the current number of existing VVN for the port/year.
    /// Tries to obtain the port code from environment variable "VVN_PORT_CODE" if not provided.
    /// Throws an ArgumentException if the environment variable is not set.
    /// </summary>
    public static VesselVisitNotificationId CreateNext(int existingCount)
    {
        var envPort = Environment.GetEnvironmentVariable("VVN_PORT_CODE");
        if (string.IsNullOrWhiteSpace(envPort))
            throw new ArgumentException("Port code must be provided either via parameter or environment variable 'VVN_PORT_CODE'.");

        return CreateNext(existingCount, envPort);
    }

    /// <summary>
    /// Returns the string representation of the VesselVisitNotificationId.
    /// </summary>
    /// <returns>
    /// The string value of the identifier.
    /// </returns>
    public override string ToString() => Value;

    /// <summary>
    /// Determines whether the specified object is equal to the current VesselVisitNotificationId.
    /// </summary>
    /// <param name="obj">
    /// The object to compare with the current VesselVisitNotificationId.
    /// </param>
    /// <returns>
    /// True if the specified object is equal to the current VesselVisitNotificationId; otherwise, false.
    /// </returns>
    public override bool Equals(object? obj) => Equals(obj as VesselVisitNotificationId);

    /// <summary>
    /// Determines whether the specified VesselVisitNotificationId is equal to the current VesselVisitNotificationId.
    /// </summary>
    /// <param name="other">
    /// The VesselVisitNotificationId to compare with the current VesselVisitNotificationId.
    /// </param>
    /// <returns>
    /// True if the specified VesselVisitNotificationId is equal to the current VesselVisitNotificationId; otherwise, false.
    /// </returns>
    public bool Equals(VesselVisitNotificationId? other) => other is not null && string.Equals(Value, other.Value, StringComparison.Ordinal);

    /// <summary>
    /// Returns a hash code for the VesselVisitNotificationId.
    /// </summary>
    /// <returns>
    /// A hash code for the VesselVisitNotificationId.
    /// </returns>
    public override int GetHashCode() => Value.GetHashCode(StringComparison.Ordinal);

    /// <summary>
    /// Implicit conversion from VesselVisitNotificationId to string.
    /// </summary>
    /// <param name="id">
    /// The VesselVisitNotificationId to convert.
    /// </param>
    /// <returns>
    /// The string representation of the VesselVisitNotificationId.
    /// </returns>
    public static implicit operator string(VesselVisitNotificationId id) => id.Value;

    /// <summary>
    /// Equality operator for VesselVisitNotificationId.
    /// </summary>
    /// <param name="a">
    /// The first VesselVisitNotificationId to compare.
    /// </param>
    /// <param name="b">
    /// The second VesselVisitNotificationId to compare.
    /// </param>
    /// <returns>
    /// True if both VesselVisitNotificationId are equal; otherwise, false.
    /// </returns>
    public static bool operator ==(VesselVisitNotificationId? a, VesselVisitNotificationId? b) => Equals(a, b);
    /// <summary>
    /// Inequality operator for VesselVisitNotificationId.
    /// </summary>
    /// <param name="a">
    /// The first VesselVisitNotificationId to compare.
    /// </param>
    /// <param name="b">
    /// The second VesselVisitNotificationId to compare.
    /// </param>
    /// <returns>
    /// True if both VesselVisitNotificationId are not equal; otherwise, false.
    /// </returns>
    public static bool operator !=(VesselVisitNotificationId? a, VesselVisitNotificationId? b) => !Equals(a, b);
}