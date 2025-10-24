using System.Text.RegularExpressions;

namespace Domain.Model.Shared;

/// <summary>
/// Represents a normalized citizen identifier.
/// </summary>
public sealed class CitizenId 
{
    /// <summary>
    /// The normalized citizen identifier value.
    /// </summary>
    public string Value { get; }

    /// <summary>
    /// Orm constructor
    /// </summary>
    /// <param name="value"></param>
    private CitizenId(string value)
    {
        Value = value;
    }

    /// <summary>
    /// Try to create a normalized CitizenId from the provided input.
    /// This method removes common separators (space, dash, slash, dot), uppercases the result
    /// and accepts alphanumeric identifiers between 3 and 30 characters.
    /// </summary>
    /// <param name="input">
    /// The input citizen identifier string.
    /// </param>
    /// <param name="result">
    /// The resulting CitizenId if creation was successful; otherwise, null.
    /// </param>
    /// <returns>
    /// True if the CitizenId was successfully created; otherwise, false.
    /// </returns>
    public static bool TryCreate(string? input, out CitizenId? result)
    {
        result = null;
        if (string.IsNullOrWhiteSpace(input))
            return false;

        var normalized = Normalize(input);

        if (IsPortugueseCitizenCard(normalized))
        {
            result = new CitizenId(normalized);
            return true;
        }

        return false;
    }

    /// <summary>
    /// Validates if the provided string is a valid Portuguese Citizen Card number.
    /// </summary>
    /// <param name="s">
    /// The input string to validate.
    /// </param>
    /// <returns>
    /// True if the string is a valid Portuguese Citizen Card number; otherwise, false.
    /// </returns>
    private static bool IsPortugueseCitizenCard(string s)
    {
        if (string.IsNullOrEmpty(s)) return false;
        if (s.Length != 11) return false;

        if (!Regex.IsMatch(s.Substring(0, 9), "^\\d{9}$")) return false;

        if (!Regex.IsMatch(s.Substring(9, 2), "^[A-Z0-9]{2}$")) return false;

        if (!char.IsDigit(s[10])) return false;
        
        int[] values = new int[10];
        for (int i = 0; i < 10; i++)
        {
            char c = s[i];
            if (char.IsDigit(c)) values[i] = c - '0';
            else if (char.IsLetter(c)) values[i] = (c - 'A') + 10;
            else return false; 
        }
        
        int[] weights = new int[10] { 10,9,8,7,6,5,4,3,2,1 };
        long sum = 0;
        for (int i = 0; i < 10; i++) sum += values[i] * weights[i];

        int remainder = (int)(sum % 11);
        int check = 11 - remainder;
        if (check >= 10) check = 0;

        int actualCheck = s[10] - '0';
        return check == actualCheck;
    }

    /// <summary>
    /// Parse the provided input into a CitizenId.
    /// </summary>
    /// <param name="input">
    /// The input citizen identifier string.
    /// </param>
    /// <returns>
    /// The resulting CitizenId.
    /// </returns>
    /// <exception cref="FormatException">
    /// Thrown when the input string is not a valid citizen identifier.
    /// </exception>
    public static CitizenId Parse(string input)
    {
        if (TryCreate(input, out var result))
            return result!;

        throw new FormatException($"Invalid citizen identifier: '{input}'");
    }

    /// <summary>
    /// Normalize the input string by trimming, uppercasing, and removing common separators.
    /// </summary>
    /// <param name="s">
    /// The input string to normalize.
    /// </param>
    /// <returns>
    /// The normalized string.
    /// </returns>
    private static string Normalize(string s)
    {
        var t = s.Trim().ToUpperInvariant();
        t = Regex.Replace(t, "[^A-Z0-9]", string.Empty, RegexOptions.CultureInvariant);
        return t;
    }

    /// <summary>
    /// Returns the string representation of the CitizenId.
    /// </summary>
    /// <returns>
    /// The string representation of the CitizenId.
    /// </returns>
    public override string ToString() => Value;
}