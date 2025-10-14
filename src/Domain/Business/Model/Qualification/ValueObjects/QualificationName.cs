namespace Domain.Model.Qualification.ValueObjects;

/// <summary>
/// Represents the name of a qualification with validation to ensure it meets specific criteria.
/// </summary>
public class QualificationName
{
    /// <summary>
    /// The string value of the QualificationName object.
    /// </summary>
    public string Value { get; private set; }

    /// <summary>
    /// Constructor that initializes the QualificationName object with the provided value after validation.
    /// </summary>
    /// <param name="value">
    /// the string value to set
    /// </param> 
    public QualificationName(string value)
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
    /// Returns true if the provided string contains any digit characters.
    /// </summary>
    /// <param name="s">
    /// the string to check
    /// </param> 
    /// <returns>
    /// true if contains digits, false otherwise
    /// </returns> 
    public bool ContainsDigits(string s) => !string.IsNullOrEmpty(s) && s.Any(char.IsDigit);
    
    /// <summary>
    /// Returns true if the provided string contains at least two words.
    /// </summary>
    /// <param name="s">
    /// the string to check
    /// </param> 
    /// <returns>
    /// true if at least two words, false otherwise
    /// </returns> 
    public bool HasAtLeastTwoWords(string s) => !string.IsNullOrWhiteSpace(s) && s.Trim().Split(' ', StringSplitOptions.RemoveEmptyEntries).Length >= 2;

    /// <summary>
    /// Updates the value of the Name object after validating the new value.
    /// </summary>
    /// <param name="newValue">
    /// the new string value to set
    /// </param> 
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
    /// Validates the candidate string to ensure it is non-empty, contains no digits, has at least two words, and does not exceed 150 characters.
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
            throw new ArgumentException("Name must not contain digits.", nameof(candidate));
        if (!HasAtLeastTwoWords(candidate))
            throw new ArgumentException("Name must contain at least two words.", nameof(candidate));
        if (candidate.Length > 150)
            throw new ArgumentException("Name must not exceed 150 characters.", nameof(candidate));
        return true;
    }

    /// <summary>
    /// Returns the string representation of the QualificationName object.
    /// </summary>
    /// <returns>
    /// the string value
    /// </returns> 
    public override string ToString() => Value;
}