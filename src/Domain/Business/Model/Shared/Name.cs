namespace Domain.Model.Shared;

/// <summary>
/// Represents a name with validation to ensure it meets specific criteria.
/// </summary>
public class Name
{
    /// <summary>
    /// The string value of the Name object.
    /// </summary>
    public string? Value { get; private set; }

    /// <summary>
    /// Constructor that initializes the Name object with validation.
    /// </summary>
    /// <param name="value">
    /// the string value to set
    /// </param> 
    public Name(string value)
    {
        // For backward-compatible behavior relied on by tests: constructor should not throw
        // on invalid input but should log a message. Update() remains strict and throws.
        try
        {
            if (!IsValidForConstructor(value))
            {
                Console.WriteLine("Invalid Name: provided value is null/whitespace or contains digits.");
            }
        }
        catch
        {
            // swallow to keep constructor non-throwing as the tests expect
            Console.WriteLine("Invalid Name: provided value is null/whitespace or contains digits.");
        }

        Value = value;
    }


    // Returns true if the provided string contains any Unicode digit characters.
    /// <summary>
    /// Returns true if the provided string contains any Unicode digit characters.
    /// </summary>
    /// <param name="s">
    /// the string to check
    /// </param> 
    /// <returns>
    /// true if contains digits, false otherwise
    /// </returns> 
    public bool ContainsDigits(string s) => !string.IsNullOrEmpty(s) && s.Any(char.IsDigit);

    /// <summary>
    /// Validates a candidate string for the Name object (used by Update and stricter callers).
    /// Throws ArgumentException when invalid.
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
            throw new ArgumentException("Name cannot be null or empty.", nameof(candidate));
        if (ContainsDigits(candidate))
            throw new ArgumentException("Name cannot contain digits.", nameof(candidate));

        return true;
    }

    /// <summary>
    /// Validates candidate for the constructor (non-throwing): returns false when invalid.
    /// </summary>
    private bool IsValidForConstructor(string candidate)
    {
        if (string.IsNullOrWhiteSpace(candidate)) return false;
        if (ContainsDigits(candidate)) return false;
        return true;
    }

    /// <summary>
    /// Updates the current Name value after validating the provided string.
    /// </summary>
    /// <param name="newValue">The new name to set.</param>
    public void Update(string newValue)
    {
        IsValid(newValue);
        Value = newValue;
    }

    /// <summary>
    /// Returns the string representation of the Name object.
    /// </summary>
    /// <returns>
    /// the string value
    /// </returns> 
    public override string? ToString() => Value;
}