namespace Domain.Model.Vessel.ValueObjects;

/// <summary>
/// Represents the name of a vessel with validation to ensure it meets specific criteria.
/// </summary>
public class VesselName
{
    /// <summary>
    /// The string value of the VesselName object.
    /// </summary>
    public string Value { get; private set; }

    /// <summary>
    /// Constructor that initializes the VesselName object with the provided value after validation.
    /// </summary>
    /// <param name="value">The string value to set.</param>
    /// <exception cref="ArgumentException">Thrown when the value is invalid.</exception>
    public VesselName(string value)
    {
        try
        {
            IsValid(value);
            Value = value;
        }
        catch (ArgumentException ex)
        {
            Console.WriteLine($"Invalid Name: {ex.Message}");
            throw;
        }
    }

    /// <summary>
    /// Checks if the provided string contains any digit characters.
    /// </summary>
    /// <param name="s">The string to check.</param>
    /// <returns>True if the string contains digits; otherwise, false.</returns>
    public bool ContainsDigits(string s) => !string.IsNullOrEmpty(s) && s.Any(char.IsDigit);

    /// <summary>
    /// Checks if the provided string contains at least two words.
    /// </summary>
    /// <param name="s">The string to check.</param>
    /// <returns>True if the string contains at least two words; otherwise, false.</returns>
    public bool HasAtLeastTwoWords(string s) => !string.IsNullOrWhiteSpace(s) && s.Trim().Split(' ', StringSplitOptions.RemoveEmptyEntries).Length >= 2;

    /// <summary>
    /// Updates the vessel name with a new value after validation.
    /// </summary>
    /// <param name="newValue">The new string value for the vessel name.</param>
    /// <exception cref="ArgumentException">Thrown when the new value is invalid.</exception>
    public void Update(string newValue)
    {
        try
        {
            IsValid(newValue);
            Value = newValue;
        }
        catch (ArgumentException ex)
        {
            Console.WriteLine($"Invalid Name: {ex.Message}");
            throw;
        }
    }

    /// <summary>
    /// Validates the vessel name against rules: not null/empty, no digits, at least two words, max 150 characters.
    /// </summary>
    /// <param name="candidate">The string value to validate.</param>
    /// <returns>True if the vessel name is valid.</returns>
    /// <exception cref="ArgumentException">Thrown when the value violates validation rules.</exception>
    public bool IsValid(string candidate)
    {
        if (string.IsNullOrWhiteSpace(candidate))
            throw new ArgumentException("Name cannot be null or empty.", nameof(candidate));
        if (ContainsDigits(candidate))
            throw new ArgumentException("Name must not contain digits.", nameof(candidate));
        if (!HasAtLeastTwoWords(candidate))
            throw new ArgumentException("Name must contain at least two words.", nameof(candidate));
        if (candidate.Length > 150)
            throw new ArgumentException("Name must not exceed 150 characters.", nameof(candidate));
        return true;
    }

    /// <summary>
    /// Returns the string representation of the vessel name.
    /// </summary>
    /// <returns>The vessel name as a string.</returns>
    public override string ToString() => Value;
}