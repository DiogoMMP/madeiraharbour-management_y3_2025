using System;
using System.Linq;

namespace Domain.Model.Qualification.ValueObjects;

/// <summary>
/// Represents a QualificationId value object with validation for alphanumeric characters and length constraints.
/// </summary>
public class QualificationId
{
    /// <summary>
    /// The string value of the QualificationId object.
    /// </summary>
    public string Value { get; private set; }

    /// <summary>
    /// Constructor that initializes the QualificationId object with the provided value after validation.
    /// </summary>
    /// <param name="value">
    /// the string value to set
    /// </param> 
    public QualificationId(string value)
    {
        try
        {
            IsValid(value);
            Value = value;
        }
        catch (ArgumentException ex)
        {
            Console.WriteLine($"Invalid QualificationId: {ex.Message}");
            throw;
        }
    }

    /// <summary>
    /// Returns true if the provided string contains only alphanumeric characters.
    /// </summary>
    /// <param name="s">
    /// the string to check
    /// </param> 
    /// <returns>
    /// true if alphanumeric, false otherwise
    /// </returns> 
    public bool IsAlphanumeric(string s) => !string.IsNullOrEmpty(s) && s.All(char.IsLetterOrDigit);

    /// <summary>
    /// Validates the candidate string to ensure it is non-empty, is alphanumeric, and does not exceed 15 characters.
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
            throw new ArgumentException("QualificationId cannot be null or empty.", nameof(candidate));
        if (!IsAlphanumeric(candidate))
            throw new ArgumentException("QualificationId must be alphanumeric (letters and digits only).", nameof(candidate));
        if (candidate.Length > 15)
            throw new ArgumentException("QualificationId must not exceed 15 characters.", nameof(candidate));
        return true;
    }

    /// <summary>
    /// Updates the value of the QualificationId object after validating the new value.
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
            Console.WriteLine($"Invalid QualificationId: {ex.Message}");
            throw;
        }
    }


    /// <summary>
    /// Returns the string representation of the QualificationId object.
    /// </summary>
    /// <returns>
    /// the string value
    /// </returns> 
    public override string ToString() => Value;
}