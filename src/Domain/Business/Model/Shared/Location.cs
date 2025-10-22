namespace Domain.Model.Shared;

/// <summary>
/// Represents a location with validation and equality checks.
/// Use <see cref="Create"/> to instantiate.
/// </summary>
public class Location : IEquatable<Location>
{
    /// <summary>
    /// The value of the location.
    /// </summary>
    public string Value { get; init; }

    /// <summary>
    /// Constructor is private to enforce the use of the factory method.
    /// </summary>
    private Location(string value)
    {
        Value = value;
    }

    /// <summary>
    /// Creates a new instance of <see cref="Location"/> after validating the input.
    /// </summary>
    /// <param name="value"> Value of the location. </param>
    /// <returns> The Location </returns>
    /// <exception cref="ArgumentException">
    /// Thrown when the provided value is null or empty.
    /// </exception>
    public static Location Create(string? value)
    {
        var trimmed = value?.Trim();
        if (string.IsNullOrWhiteSpace(trimmed))
            throw new ArgumentException("Location cannot be empty.", nameof(value));

        return new Location(trimmed);
    }

    /// <summary>
    /// Returns the string representation of the location value.
    /// </summary>
    public override string ToString() => Value;

    /// <summary>
    /// Equality members
    /// </summary>
    public override bool Equals(object? obj) => Equals(obj as Location);

    /// <summary>
    /// Checks equality between two Location instances.
    /// </summary>
    public bool Equals(Location? other) =>
        other != null && string.Equals(Value, other.Value, StringComparison.Ordinal);

    /// <summary>
    /// Returns the hash code for the Location value.
    /// </summary>
    public override int GetHashCode() => StringComparer.Ordinal.GetHashCode(Value);

    /// <summary>
    /// Implicit conversion from Location to string.
    /// </summary>
    public static implicit operator string(Location? location) => location?.Value ?? string.Empty;

    /// <summary>
    /// Equality operators
    /// </summary>
    public static bool operator ==(Location? left, Location? right) => Equals(left, right);

    /// <summary>
    /// Inequality operator
    /// </summary>
    public static bool operator !=(Location? left, Location? right) => !Equals(left, right);
}