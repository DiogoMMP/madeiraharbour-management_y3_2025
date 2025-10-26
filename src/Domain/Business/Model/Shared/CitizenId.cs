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


        if (IsPortugueseCitizenCard(input))
        {
            result = new CitizenId(input);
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
        if (s.Length is < 8 or > 8)
            return false;
        if (!Regex.IsMatch(s, "^[0-9]{8}$", RegexOptions.CultureInvariant))
        {
            return false;
        }
        return true;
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
    /// Returns the string representation of the CitizenId.
    /// </summary>
    /// <returns>
    /// The string representation of the CitizenId.
    /// </returns>
    public override string ToString() => Value;
}