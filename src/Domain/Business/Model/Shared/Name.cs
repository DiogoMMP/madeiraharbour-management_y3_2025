using System;
using System.Linq;

namespace Domain.Model.Shared;

/// <summary>
/// Represents a name with validation to ensure it meets specific criteria.
/// </summary>
public class Name
{
    /// <summary>
    /// The string value of the Name object.
    /// </summary>
    public string Value { get; private set; }

    /// <summary>
    /// Constructor that initializes the Name object with validation.
    /// </summary>
    /// <param name="value">
    /// the string value to set
    /// </param> 
    public Name(string value)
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
    /// Updates the value of the Name object with validation.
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
    /// Validates a candidate string for the Name object.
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
    /// Returns the string representation of the Name object.
    /// </summary>
    /// <returns>
    /// the string value
    /// </returns> 
    public override string ToString() => Value;
}