namespace Domain.Model.Dock.ValueObjects;

/// <summary>
/// Value Object to the name of a dock.
/// Use <see cref="Create"/> to instantiate.
/// </summary>
public class DockName
{
    /// <summary>
    /// The value of the dock name.
    /// </summary>
    public string Value { get; init; }

    /// <summary>
    /// Constructor is private to enforce the use of the factory method.
    /// </summary>
    /// <param name="value"> Value of the dock name. </param>
    private DockName(string value) => Value = value;

    /// <summary>
    /// Creates a new instance of <see cref="DockName"/> after validating the input.
    /// </summary>
    /// <param name="value"> Value of the dock name. </param>
    /// <returns> The Dock Name </returns>
    /// <exception cref="ArgumentException">
    /// Thrown when the provided value is null, empty, or exceeds 100 characters.
    /// </exception>
    public static DockName Create(string? value)
    {
        if (string.IsNullOrWhiteSpace(value))
            throw new ArgumentException("Dock name must not be empty.", nameof(value));

        var trimmed = value!.Trim();
        if (trimmed.Length > 100)
            throw new ArgumentException("Dock name is too long.", nameof(value));

        return new DockName(trimmed);
    }

    /// <summary>
    /// Returns the string representation of the dock name value.
    /// </summary>
    public override string ToString() => Value;

    /// <summary>
    /// Equality members
    /// </summary>
    public override bool Equals(object? obj) => Equals(obj as DockName);

    /// <summary>
    /// Checks equality between two DockName instances.
    /// </summary>
    public bool Equals(DockName? other) => other != null && Value == other.Value;

    /// <summary>
    /// Returns the hash code for the DockName value.
    /// </summary>
    public override int GetHashCode() => Value.GetHashCode();

    /// <summary>
    /// Implicit conversion from DockName to String.
    /// </summary>
    public static implicit operator string(DockName? d) => d?.Value ?? string.Empty;

    /// <summary>
    /// True if both DockName instances are equal.
    /// </summary>
    public static bool operator ==(DockName? left, DockName? right) => Equals(left, right);

    /// <summary>
    /// True if both DockName instances are not equal.
    /// </summary>
    public static bool operator !=(DockName? left, DockName? right) => !Equals(left, right);
}