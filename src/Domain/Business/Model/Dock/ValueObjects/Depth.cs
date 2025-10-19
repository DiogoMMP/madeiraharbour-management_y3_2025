namespace Domain.Model.Dock.ValueObjects;

/// <summary>
/// Value object representing the depth of a dock.
/// Use <see cref="Create"/> to instantiate.
/// </summary>
public class Depth : IEquatable<Depth>
{
    /// <summary>
    /// Value of the depth in meters, rounded to three decimal places.
    /// </summary>
    public decimal Value { get; }

    /// <summary>
    /// Private constructor to enforce the use of the factory method.
    /// </summary>
    /// <param name="value"> Value of the depth </param>
    private Depth(decimal value)
    {
        Value = value;
    }

    /// <summary>
    /// Creates a new instance of <see cref="Depth"/> after validating the input.
    /// </summary>
    /// <param name="value"> Value of the depth in meters </param>
    /// <returns> The Depth </returns>
    /// <exception cref="ArgumentOutOfRangeException">
    /// Thrown when the provided value is negative.
    /// </exception>
    public static Depth Create(decimal value)
    {
        if (value < 0m) throw new ArgumentOutOfRangeException(nameof(value), "Depth must be greater or equal to 0.");
        var normalized = decimal.Round(value, 3);
        return new Depth(normalized);
    }

    /// <summary>
    /// Returns the string representation of the depth value.
    /// </summary>
    public override string ToString() => Value.ToString();

    /// <summary>
    /// Equality members
    /// </summary>
    public override bool Equals(object? obj) => Equals(obj as Depth);

    /// <summary>
    /// Checks equality between two Depth instances.
    /// </summary>
    public bool Equals(Depth? other) => other != null && Value == other.Value;

    /// <summary>
    /// Returns the hash code for the depth value.
    /// </summary>
    public override int GetHashCode() => Value.GetHashCode();

    /// <summary>
    /// Implicit conversion from Depth to decimal.
    /// </summary>
    public static implicit operator decimal(Depth d) => d?.Value ?? 0m;

    /// <summary>
    /// True if both Depth instances are equal.
    /// </summary>
    public static bool operator ==(Depth? left, Depth? right) => Equals(left, right);

    /// <summary>
    /// True if both Depth instances are not equal.
    /// </summary>
    public static bool operator !=(Depth? left, Depth? right) => !Equals(left, right);
}