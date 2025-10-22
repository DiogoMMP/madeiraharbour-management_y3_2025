namespace Domain.Model.Dock.ValueObjects;

/// <summary>
/// Value object representing the length of a dock.
/// Use <see cref="Create"/> to instantiate.
/// </summary>
public class Length : IEquatable<Length>
{
    /// <summary>
    /// Value of the length in meters, rounded to three decimal places.
    /// </summary>
    public decimal Value { get; init; }

    /// <summary>
    /// Private constructor to enforce the use of the factory method.
    /// </summary>
    private Length(decimal value)
    {
        Value = value;
    }

    /// <summary>
    /// Creates a new instance of <see cref="Length"/> after validating the input.
    /// </summary>
    /// <param name="value"> Value of the length in meters </param>
    /// <returns> The Length </returns>
    /// <exception cref="ArgumentOutOfRangeException">
    /// Thrown when the provided value is negative.
    /// </exception>
    public static Length Create(decimal value)
    {
        if (value < 0m) throw new ArgumentOutOfRangeException(nameof(value), "Length must be greater or equal to 0.");
        var normalized = decimal.Round(value, 3);
        return new Length(normalized);
    }

    /// <summary>
    /// Returns the string representation of the length value.
    /// </summary>
    public override string ToString() => Value.ToString();

    /// <summary>
    /// Equality members
    /// </summary>
    public override bool Equals(object? obj) => Equals(obj as Length);

    /// <summary>
    /// Checks equality between two Length instances.
    /// </summary>
    public bool Equals(Length? other) => other != null && Value == other.Value;

    /// <summary>
    /// Returns the hash code for the length value.
    /// </summary>
    public override int GetHashCode() => Value.GetHashCode();

    /// <summary>
    /// Implicit conversion from Length to decimal.
    /// </summary>
    public static implicit operator decimal(Length d) => d?.Value ?? 0m;

    /// <summary>
    /// Equality operators
    /// </summary>
    public static bool operator ==(Length? left, Length? right) => Equals(left, right);

    /// <summary>
    /// Inequality operators
    /// </summary>
    public static bool operator !=(Length? left, Length? right) => !Equals(left, right);
}