namespace Domain.Model.PortAuthorityOfficer.ValueObjects;

using System;

public class PortAuthorityOfficerId
{
    /// <summary>
    /// The string value of the PortAuthorityOfficerId object.
    /// </summary>
    public string? Value { get; private set; }

    /// <summary>
    /// Constructor that initializes the PortAuthorityOfficerId object with the provided value after validation.
    /// </summary>
    /// <param name="value">
    /// the string value to set
    /// </param> 
    public PortAuthorityOfficerId(string value)
    {
        try
        {
            IsValid(value);
            Value = value;
        }
        catch (ArgumentException ex)
        {
            Console.WriteLine($"Invalid PortAuthorityOfficerId: {ex.Message}");
        }
    }

    /// <summary>
    /// Returns true if the provided string is a valid GUID in canonical 'D' format (8-4-4-4-12 lowercase/uppercase allowed).
    /// Example: 3217dec2-c766-4100-be20-f4d999e60b70
    /// </summary>
    /// <param name="s">the string to check</param>
    public bool IsGuid(string s) => !string.IsNullOrWhiteSpace(s) && Guid.TryParseExact(s, "D", out _);

    /// <summary>
    /// Validates the candidate string to ensure it is a non-empty GUID in canonical 'D' format.
    /// </summary>
    /// <param name="candidate">the string to validate</param>
    /// <returns>true if valid</returns>
    /// <exception cref="ArgumentException">if the candidate is invalid</exception>
    public bool IsValid(string candidate)
    {
        if (string.IsNullOrWhiteSpace(candidate))
            throw new ArgumentException("PortAuthorityOfficerId cannot be null or empty.", nameof(candidate));
        if (!IsGuid(candidate))
            throw new ArgumentException($"PortAuthorityOfficerId must be a valid GUID in format 'xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx'. {candidate}", nameof(candidate));
        return true;
    }

    /// <summary>
    /// Updates the value of the PortAuthorityOfficerId object after validating the new value.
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
            Console.WriteLine($"Invalid PortAuthorityOfficerId: {ex.Message}");
        }
    }


    /// <summary>
    /// Returns the string representation of the PortAuthorityOfficerId object.
    /// </summary>
    /// <returns>
    /// the string value
    /// </returns> 
    public override string? ToString() => Value;
}
