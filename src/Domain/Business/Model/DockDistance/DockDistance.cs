/*
namespace Domain.Model.Shared;

/// <summary>
/// Represents distances from a dock to various storage areas.
/// The distances are stored in a dictionary where keys are storage area identifiers and values are distances in decimal format.
/// Use <see cref="Create"/> to instantiate.
/// </summary>
public class DockDistance : IEquatable<DockDistance>
{
    /// <summary>
    /// Dictionary containing distances to various storage areas, with keys as storage area identifiers and values as distances.
    /// </summary>
    public Dictionary<string, decimal> Value { get; }

    /// <summary>
    /// Private constructor to enforce the use of the factory method.
    /// </summary>
    private DockDistance(Dictionary<string, decimal> value) => Value = value;

    /// <summary>
    /// Creates a new instance of <see cref="DockDistance"/> after validating the input.
    /// </summary>
    /// <param name="distances"> Dictionary containing distances to various storage areas. Keys are storage area identifiers, values are distances in decimal format. </param>
    /// <returns> The DockDistance </returns>
    /// <exception cref="ArgumentNullException">
    /// Thrown when the provided dictionary is null.
    /// </exception>
    /// <exception cref="ArgumentException">
    /// Thrown when any key in the dictionary is null, empty, or whitespace.
    /// </exception>
    /// <exception cref="ArgumentOutOfRangeException">
    /// Thrown when any value in the dictionary is negative.
    /// </exception>
    public static DockDistance Create(IDictionary<string, decimal>? distances)
    {
        if (distances == null) throw new ArgumentNullException(nameof(distances));

        var dict = new Dictionary<string, decimal>(StringComparer.Ordinal);
        foreach (var kv in distances)
        {
            if (string.IsNullOrWhiteSpace(kv.Key))
                throw new ArgumentException("Dock key cannot be empty.", nameof(distances));

            var key = kv.Key.Trim();
            if (kv.Value < 0m)
                throw new ArgumentOutOfRangeException(nameof(distances), "Distance must be greater or equal to 0.");

            dict[key] = decimal.Round(kv.Value, 3);
        }

        return new DockDistance(dict);
    }

    /// <summary>
    /// Returns the string representation of the dock distances.
    /// </summary>
    public override string ToString() =>
        string.Join(", ", Value.Select(kv => $"{kv.Key}:{kv.Value}"));

    /// <summary>
    /// Equality members
    /// </summary>
    public override bool Equals(object? obj) => Equals(obj as DockDistance);

    /// <summary>
    /// Checks equality between two DockDistance instances.
    /// </summary>
    public bool Equals(DockDistance? other)
    {
        if (other is null) return false;
        if (ReferenceEquals(this, other)) return true;
        if (Value.Count != other.Value.Count) return false;

        foreach (var kv in Value)
        {
            if (!other.Value.TryGetValue(kv.Key, out var v) || v != kv.Value)
                return false;
        }

        return true;
    }

    /// <summary>
    /// Returns the hash code for the DockDistance value.
    /// </summary>
    public override int GetHashCode()
    {
        var hash = new HashCode();
        foreach (var kv in Value.OrderBy(k => k.Key, StringComparer.Ordinal))
        {
            hash.Add(kv.Key, StringComparer.Ordinal);
            hash.Add(kv.Value);
        }

        return hash.ToHashCode();
    }

    /// <summary>
    /// Implicit conversion from DockDistance to Dictionary.
    /// </summary>
    public static implicit operator Dictionary<string, decimal>(DockDistance? d) =>
        d == null
            ? new Dictionary<string, decimal>()
            : new Dictionary<string, decimal>(d.Value, StringComparer.Ordinal);

    /// <summary>
    /// Equality operators
    /// </summary>
    public static bool operator ==(DockDistance? left, DockDistance? right) => Equals(left, right);

    /// <summary>
    /// Inequality operators
    /// </summary>
    public static bool operator !=(DockDistance? left, DockDistance? right) => !Equals(left, right);
}
*/