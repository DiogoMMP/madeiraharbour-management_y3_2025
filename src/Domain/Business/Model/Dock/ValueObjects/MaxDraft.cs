namespace Domain.Model.Dock.ValueObjects;

/// <summary>
/// Value Object representing the maximum draft of a dock.
/// Use <see cref="Create"/> to instantiate.
/// </summary>
public class MaxDraft : IEquatable<MaxDraft>
{
    /// <summary>
    /// Value of the maximum draft in meters, rounded to three decimal places.
    /// </summary>
    public decimal Value { get; init; }

    /// <summary>
    /// Private constructor to enforce the use of the factory method.
    /// </summary>
    private MaxDraft(decimal value)
    {
        Value = value;
    }

    /// <summary>
    /// Creates a new instance of <see cref="MaxDraft"/> after validating the input.
    /// </summary>
    /// <param name="value"> Value of the maximum draft in meters </param>
    /// <returns> The MaxDraft </returns>
    /// <exception cref="ArgumentOutOfRangeException">
    /// Thrown when the provided value is negative.
    /// </exception>
    public static MaxDraft Create(decimal value)
    {
        if (value < 0m) throw new ArgumentOutOfRangeException(nameof(value), "MaxDraft must be greater or equal to 0.");
        var normalized = decimal.Round(value, 3);
        return new MaxDraft(normalized);
    }

    /// <summary>
    /// Returns the string representation of the maximum draft value.
    /// </summary>
    public override string ToString() => Value.ToString();

    /// <summary>
    /// Equality members
    /// </summary>
    public override bool Equals(object? obj) => Equals(obj as MaxDraft);

    /// <summary>
    /// Checks equality between two MaxDraft instances.
    /// </summary>
    public bool Equals(MaxDraft? other) => other != null && Value == other.Value;

    /// <summary>
    /// Returns the hash code for the maximum draft value.
    /// </summary>  
    public override int GetHashCode() => Value.GetHashCode();

    /// <summary>
    /// Implicit conversion from MaxDraft to decimal.
    /// </summary>
    public static implicit operator decimal(MaxDraft d) => d?.Value ?? 0m;

    /// <summary>
    /// Equality operators
    /// </summary>
    public static bool operator ==(MaxDraft? left, MaxDraft? right) => Equals(left, right);

    /// <summary>
    /// Inequality operator
    /// </summary>
    public static bool operator !=(MaxDraft? left, MaxDraft? right) => !Equals(left, right);
}