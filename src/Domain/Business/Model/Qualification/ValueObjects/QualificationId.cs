using System;
using System.Linq;

namespace Domain.Model.Qualification.ValueObjects;

public class QualificationId : IQualificationId
{
    // The string value of the QualificationId object.
    public string value { get; private set; }

    // Constructor that initializes the QualificationId object with validation.
    public QualificationId(string value)
    {
        try
        {
            IsValid(value);
            this.value = value;
        }
        catch (ArgumentException ex)
        {
            Console.WriteLine($"Invalid QualificationId: {ex.Message}");
            throw;
        }
    }

    // Returns true if the provided string contains only Unicode digit characters.
    public bool ContainsDigits(string s) => !string.IsNullOrEmpty(s) && s.All(char.IsDigit);

    // Validates a candidate string for the QualificationId object.
    public bool IsValid(string candidate)
    {
        if (string.IsNullOrWhiteSpace(candidate))
            throw new ArgumentException("QualificationId cannot be null or empty.", nameof(candidate));
        if (!ContainsDigits(candidate))
            throw new ArgumentException("QualificationId should only contain digits.", nameof(candidate));
        #warning ToDo: Add Service call to check uniqueness in the system if needed.
        return true;
    }

    // Updates the value of the QualificationId object with validation.
    public void Update(string newValue)
    {
        try
        {
            IsValid(newValue);
            value = newValue;
        }
        catch (ArgumentException ex)
        {
            Console.WriteLine($"Invalid QualificationId: {ex.Message}");
            throw;
        }
    }


    // Returns the string representation of the QualificationId object.
    public override string ToString() => value;
}