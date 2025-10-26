namespace Domain.Model.PhysicalResource.ValueObjects;

/// <summary>
/// Represents the unique identifier for a Physical Resource.
/// </summary>
public class PhysicalResourceId
{
    public string Value { get; }

    public PhysicalResourceId(string value)
    {
        if (string.IsNullOrWhiteSpace(value))
            throw new ArgumentException("PhysicalResourceId cannot be null or empty.", nameof(value));
        if (value.Length > 20)
            throw new ArgumentException("PhysicalResourceId cannot exceed 20 characters.", nameof(value));
        Value = value;
    }

    public override bool Equals(object? obj) =>
        obj is PhysicalResourceId other && Value.Equals(other.Value, StringComparison.OrdinalIgnoreCase);

    public override int GetHashCode() => Value.GetHashCode(StringComparison.OrdinalIgnoreCase);
}
