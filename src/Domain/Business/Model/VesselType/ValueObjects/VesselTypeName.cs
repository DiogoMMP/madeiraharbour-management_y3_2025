namespace Domain.Model.VesselType.ValueObjects;

/// <summary>
/// Represents the name of a vessel with validation to ensure it meets specific criteria.
/// </summary>
public class VesselTypeName
{
    /// <summary>
    /// The string value of the VesselName object.
    /// </summary>
    public string Value { get; private set; }

    /// <summary>
    /// Constructor that initializes the VesselName object with the provided value after validation.
    /// </summary>
    /// <param name="value">
    /// the string value to set
    /// </param> 
    public VesselTypeName(string value)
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

        // Formato obrigatório: VT + 5 dígitos entre 1 e 9
        if (!System.Text.RegularExpressions.Regex.IsMatch(candidate, @"^VT[0-9]{5}$"))
            throw new ArgumentException("Name must follow format VTXXXXX where X is 0-9.", nameof(candidate));

        return true;
    }

    /// <summary>
    /// Returns the string representation of the VesselName object.
    /// </summary>
    /// <returns>
    /// the string value
    /// </returns> 
    public override string ToString() => Value;
}