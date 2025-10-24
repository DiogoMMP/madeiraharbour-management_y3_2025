namespace Domain.Model.VesselVisitNotification.ValueObjects;

/// <summary>
/// Represents a reason value object.
/// Will be only completed when VVN is approved or rejected.
/// </summary>
public class Reason
{
    /// <summary>
    /// Initializes a new instance of the Reason class.
    /// </summary>
    public string? Value { get; private set; }
    
    /// <summary>
    /// Constructor that initializes the Reason object with the provided value after validation.
    /// </summary>
    /// <param name="value">
    /// the string value to set
    /// </param>
    public Reason(string value)
    {
        try
        {
            IsValid(value);
            Value = value;
        }
        catch (ArgumentException ex)
        {
            Console.WriteLine($"Invalid Reason: {ex.Message}");
        }
    }
    
    /// <summary>
    /// Validates the candidate string to ensure it is not null, empty, or whitespace.
    /// </summary>
    /// <param name="candidate">
    /// the string to validate
    /// </param>
    /// <returns>
    /// true if valid
    /// </returns>
    /// <exception cref="ArgumentException">
    /// if the candidate is invalid
    /// </exception>
    public bool IsValid(string candidate)
    {
        if (string.IsNullOrWhiteSpace(candidate))
            throw new ArgumentException("Reason cannot be null or empty.", nameof(candidate));
        return true;
    }
    
    /// <summary>
    /// Returns the string representation of the Reason object.
    /// </summary>
    /// <returns>
    /// the string value
    /// </returns>
    public override string? ToString() => Value;
}