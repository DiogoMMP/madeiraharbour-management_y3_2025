using System.Text.RegularExpressions;

namespace Domain.Model.StorageArea.ValueObjects;

public class StorageId
{
    
    /// <summary>
    /// Value of the dock ID.
    /// </summary>
    public string Value { get; init; }
    
    /// <summary>
    /// Private constructor to enforce the use of the factory method.
    /// </summary>
    /// <param name="value"> Value of the dock id </param>
    public StorageId(string value) => Value = value;
    
    /// <summary>
    /// Creates a new instance of <see cref="StorageId"/> after validating the input.
    /// </summary>
    /// <param name="value"> Value of the storage id </param>
    /// <returns> The Storage ID </returns>
    /// <exception cref="ArgumentException">
    /// Thrown when the provided value is null, empty, or does not match the required format.
    /// </exception>
    public static StorageId Create(string? value)
    {
        if (string.IsNullOrWhiteSpace(value))
            throw new ArgumentException("Storage ID cannot be empty.", nameof(value));

        var trimmed = value.Trim().ToUpperInvariant();

        // Enforce format: 'SA' followed by exactly 5 digits, e.g. SA12345
        if (!Regex.IsMatch(trimmed, @"^SA\d{5}$"))
            throw new ArgumentException("Storage ID must start with 'SA' followed by 5 digits (e.g., SA12345).", nameof(value));

        return new StorageId(trimmed);
    }
    
    /// <summary>
    /// Returns the string representation of the dock id value.
    /// </summary>
    public override string ToString() => Value;

    /// <summary>
    /// Checks equality between two StorageId instances.
    /// </summary>
    public bool Equals(StorageId? other) => other != null && Value == other.Value;
    
    public override bool Equals(object? obj) => obj is StorageId other && Equals(other);
    public override int GetHashCode() => Value?.GetHashCode() ?? 0;
    
}