using System;
using System.Linq;

namespace Domain.Model.Qualification.ValueObjects;

public class QualificationName : IQualificationName
{
    // The string value of the QualificationName object.
    public string Value { get; private set; }

    // Constructor that initializes the QualificationName object with validation.
    public QualificationName(string value)
    {
        try
        {
            IsValid(value);
            Value = value;
        }
        catch (ArgumentException ex)
        {
            // Print the validation error message and rethrow so callers know construction failed.
            Console.WriteLine($"Invalid Name: {ex.Message}");
            throw;
        }
    }


    // Returns true if the provided string contains any Unicode digit characters.
    public bool ContainsDigits(string s) => !string.IsNullOrEmpty(s) && s.Any(char.IsDigit);

    // Updates the value of the Name object with validation.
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

    // Validates a candidate string for the Name object.
    public bool IsValid(string candidate)
    {
        if (string.IsNullOrWhiteSpace(candidate))
            throw new ArgumentException("Name cannot be null or empty.", nameof(candidate));
        if (ContainsDigits(candidate))
            throw new ArgumentException("Name cannot contain digits.", nameof(candidate));

        #warning ToDo: Add Service call to check uniqueness in the system if needed.
        return true;
    }

    // Returns the string representation of the Name object.
    public override string ToString() => Value;
}