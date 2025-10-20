using System.Text.RegularExpressions;

namespace Domain.Model.Staff.ValueObjects;

/// <summary>
/// Represents a StaffMemberId value object with validation for Portuguese NIF numbers.
/// </summary>
public class StaffMemberId
{
    /// <summary>
    /// The string value of the StaffMemberId object.
    /// </summary>
    public string Value { get; private set; }
    
    /// <summary>
    /// Constructor that initializes the StaffMemberId object with the provided value after validation.
    /// </summary>
    /// <param name="value">
    /// the string value to set
    /// </param>
    /// <exception cref="ArgumentException">
    /// if the provided value is not a valid NIF number
    /// </exception>
    public StaffMemberId (string value)
    {
        try
        {
            if (!Nif(value))
            {
                throw new ArgumentException("Invalid NIF number.");
            }
            Value = value;
        }
        catch (ArgumentException ex)
        {
            Console.WriteLine($"Invalid StaffMemberId: {ex.Message}");
            throw;
        }
    }
    
    /// <summary>
    /// Method thaat verifies if a given NIF number is valid according to Portuguese NIF rules.
    /// </summary>
    /// <param name="nifNumber">
    /// the NIF number to validate
    /// </param>
    /// <returns>
    /// true if valid, false otherwise
    /// </returns>
    public static bool Nif(string nifNumber)
    {
        int size = 9; 

        string filteredNumber = Regex.Match(nifNumber, @"[0-9]+").Value; 

        if (filteredNumber.Length != size || int.Parse(filteredNumber[0].ToString()) == 0) { return false; } 
        
        int checkSum = 0;
        
        for (int i = 0; i < size - 1; i++)
        {
            checkSum += (int.Parse(filteredNumber[i].ToString()))*(size - i);
        }

        int verificationDigit = 11-(checkSum % 11);
           
        if (verificationDigit > 9) { verificationDigit = 0; }

        return verificationDigit == int.Parse(filteredNumber[size - 1].ToString());

    }

    /// <summary>
    /// Returns the string representation of the StaffMemberId.
    /// </summary>
    /// <returns>
    /// Returns the string representation of the StaffMemberId.
    /// </returns>
    public override string ToString() => Value;
    
}