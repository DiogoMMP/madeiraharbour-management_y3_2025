using System.Text.RegularExpressions;

namespace Domain.Model.Dock.ValueObjects;

/// <summary>
/// Value Object to the ID of a dock.
/// Use <see cref="Create"/> to instantiate.
/// </summary>
public class DockId
{
    /// <summary>
    /// Value of the dock ID.
    /// </summary>
    public string Value { get; init; }
    
    /// <summary>
    /// Private constructor to enforce the use of the factory method.
    /// </summary>
    /// <param name="value"> Value of the dock id </param>
    private DockId(string value) => Value = value;
    
    /// <summary>
    /// Creates a new instance of <see cref="DockId"/> after validating the input.
    /// </summary>
    /// <param name="value"> Value of the dock id </param>
    /// <returns> The Dock ID </returns>
    /// <exception cref="ArgumentException">
    /// Thrown when the provided value is null, empty, or does not match the required format.
    /// </exception>
    public static DockId Create(string? value)
    {
        if (string.IsNullOrWhiteSpace(value))
            throw new ArgumentException("Dock ID cannot be empty.", nameof(value));

        var trimmed = value!.Trim().ToUpperInvariant();

        if (!Regex.IsMatch(trimmed, @"^D\d{5}$"))
            throw new ArgumentException("Dock ID must start with 'D' followed by 5 digits (e.g., D12345).", nameof(value));

        return new DockId(trimmed);
    }
    
    /// <summary>
    /// Returns the string representation of the dock id value.
    /// </summary>
    public override string ToString() => Value;

    /// <summary>
    /// Equality members
    /// </summary>
    public override bool Equals(object? obj) => Equals(obj as DockId);

    /// <summary>
    /// Checks equality between two DockId instances.
    /// </summary>
    public bool Equals(DockId? other) => other != null && Value == other.Value;

    /// <summary>
    /// Returns the hash code for the DockId value.
    /// </summary>
    public override int GetHashCode() => Value.GetHashCode();

    /// <summary>
    /// Implicit conversion from DockId to String.
    /// </summary>
    public static implicit operator string(DockId? d) => d?.Value ?? string.Empty;

    /// <summary>
    /// True if both DockId instances are equal.
    /// </summary>
    public static bool operator ==(DockId? left, DockId? right) => Equals(left, right);

    /// <summary>
    /// True if both DockId instances are not equal.
    /// </summary>
    public static bool operator !=(DockId? left, DockId? right) => !Equals(left, right);
}