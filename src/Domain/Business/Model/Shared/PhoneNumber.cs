namespace Domain.Model.Shared;

using System;
using System.Text.RegularExpressions;

/// <summary>
/// Represents a Portuguese phone number with validation.
/// </summary>
public class PhoneNumber
{
    /// <summary>
    /// The string value of the PhoneNumber object.
    /// </summary>
    public string Value { get; private set; }

    /// <summary>
    /// Constructor that initializes the PhoneNumber object with validation.
    /// </summary>
    /// <param name="value">
    /// the string value to set
    /// </param>
    public PhoneNumber(string value)
    {
        try
        {
            string national = GetNationalDigits(value);
            Value = national;
        }
        catch (ArgumentException ex)
        {
            Console.WriteLine($"Invalid PhoneNumber: {ex.Message}");
            throw;
        }
    }

    /// <summary>
    /// Regex to match non-digit characters.
    /// </summary>
    private static readonly Regex NonDigit = new Regex(@"\D+", RegexOptions.Compiled);

    /// <summary>
    /// Validates a candidate string for the PhoneNumber object.
    /// Accepts formats like: +351912345678, 00351912345678, 912345678, 91 234 5678, 2-123-45678.
    /// Throws ArgumentException if invalid.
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
        GetNationalDigits(candidate);
        return true;
    }

    /// <summary>
    /// Extracts the 9 national digits from various input formats and validates them.
    /// Returns the 9-digit national number (no country code) or throws ArgumentException when invalid.
    /// </summary>
    private static string GetNationalDigits(string candidate)
    {
        if (string.IsNullOrWhiteSpace(candidate))
            throw new ArgumentException("Phone number cannot be null or empty.", nameof(candidate));

        string cleaned = NonDigit.Replace(candidate.Trim(), string.Empty);

        // Strip international prefixes if present: 00351 or 351
        if (cleaned.StartsWith("00351", StringComparison.Ordinal))
        {
            cleaned = cleaned.Substring(5);
        }
        else if (cleaned.StartsWith("351", StringComparison.Ordinal))
        {
            cleaned = cleaned.Substring(3);
        }

        if (cleaned.Length != 9)
            throw new ArgumentException("Phone number must contain exactly 9 digits (national significant number).",
                nameof(candidate));

        char first = cleaned[0];

        if (first != '2' && first != '9')
            throw new ArgumentException("Phone number must start with '2' (landline) or '9' (mobile).",
                nameof(candidate));

        return cleaned;
    }

    /// <summary>
    /// Returns the string representation of the PhoneNumber object (the 9 national digits).
    /// </summary>
    /// <returns>
    /// the string value
    /// </returns>
    public override string ToString() => Value;
}