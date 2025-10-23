namespace Domain.Model.Shared;

using System;
using System.Text.RegularExpressions;

/// <summary>
/// Represents a nationality using an ISO 3166-1 alpha-2 country code and the country name.
/// </summary>
public sealed class Nationality
{
    /// <summary>
    /// Two-letter ISO 3166-1 alpha-2 country code (upper-case).
    /// </summary>
    public string Code { get; private set; }

    /// <summary>
    /// Country name or display name.
    /// </summary>
    public string? Name { get; private set; }

    /// <summary>
    /// Private constructor for ORM and internal use.
    /// </summary>
    /// <param name="code">
    /// The ISO 3166-1 alpha-2 country code.
    /// </param>
    /// <param name="name">
    /// The country name/display name.
    /// </param>
    private Nationality(string code, string? name = null)
    {
        Code = code;
        Name = name;
    }

    /// <summary>
    /// Try to create
    /// </summary>
    /// <param name="code">
    /// The ISO 3166-1 alpha-2 country code.
    /// </param>
    /// <param name="name">
    /// The country name/display name.
    /// </param>
    /// <param name="result">
    /// The resulting
    /// </param>
    /// <returns>
    /// True if the Nationality was successfully created; otherwise, false.
    /// </returns>
    public static bool TryCreate(string? code, string? name, out Nationality? result)
    {
        result = null;
        if (string.IsNullOrWhiteSpace(code)) return false;

        var normalized = NormalizeCode(code);
        if (!IsValidIsoAlpha2(normalized)) return false;

        result = new Nationality(normalized, string.IsNullOrWhiteSpace(name) ? null : name.Trim());
        return true;
    }

    /// <summary>
    /// Parse the nationality from the given code and optional name.
    /// </summary>
    /// <param name="code">
    /// The ISO 3166-1 alpha-2 country code.
    /// </param>
    /// <param name="name">
    /// The country name/display name.
    /// </param>
    /// <returns>
    /// The resulting from creation.
    /// </returns>
    /// <exception cref="FormatException">
    /// Thrown when the provided code is not a valid ISO 3166-1 alpha-2 country code.
    /// </exception>
    public static Nationality Parse(string code, string? name = null)
    {
        if (TryCreate(code, name, out var result) && result != null) return result;
        throw new FormatException($"Invalid nationality code: '{code}'");
    }

    /// <summary>
    /// Updates the name/display name of the
    /// </summary>
    /// <param name="newName">
    /// The new country name/display name.
    /// </param>
    public void UpdateName(string? newName)
    {
        Name = string.IsNullOrWhiteSpace(newName) ? null : newName.Trim();
    }

    /// <summary>
    /// Returns a string representation of the Nationality.
    /// </summary>
    /// <returns>
    /// The string representation.
    /// </returns>
    public override string ToString() => Name is null ? Code : $"{Code} - {Name}";

    /// <summary>
    /// Normalize the country code by trimming and converting to upper-case.
    /// </summary>
    /// <param name="code">
    /// The country code to normalize.
    /// </param>
    /// <returns>
    /// The normalized country code.
    /// </returns>
    private static string NormalizeCode(string code) => code.Trim().ToUpperInvariant();

    /// <summary>
    /// Validates if the provided code is a valid ISO 3166-1 alpha-2 country code.
    /// </summary>
    /// <param name="code">
    /// The country code to validate.
    /// </param>
    /// <returns>
    /// True if the code is valid; otherwise, false.
    /// </returns>
    private static bool IsValidIsoAlpha2(string code)
    {
        if (string.IsNullOrEmpty(code)) return false;
        if (code.Length != 2) return false;
        return Regex.IsMatch(code, "^[A-Z]{2}$");
    }
}