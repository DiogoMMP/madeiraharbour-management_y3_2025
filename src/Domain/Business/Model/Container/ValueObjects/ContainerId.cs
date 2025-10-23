namespace Domain.Model.Container.ValueObjects;

using System;
using System.Collections.Generic;
using System.Text.RegularExpressions;

/// <summary>
/// Value object representing an ISO 6346 container identifier.
/// Format: 4 letters (owner code 3 + category id 1) + 6 digits (serial) + 1 check digit = 11 characters total.
/// Example: CSQU3054383
/// </summary>
public sealed class ContainerId : IEquatable<ContainerId>
{
    private static readonly Regex IsoRegex = new Regex("^[A-Z]{4}[0-9]{6}[0-9]$", RegexOptions.Compiled | RegexOptions.CultureInvariant);

    /// <summary>
    /// The canonical (uppercase, no spaces) container id value.
    /// </summary>
    public string Value { get; }

    private ContainerId(string value)
    {
        Value = value;
    }

    /// <summary>
    /// Attempts to parse the given input into a valid <see cref="ContainerId"/>.
    /// Returns true when parsing and check-digit validation succeed.
    /// </summary>
    /// <param name="input">
    /// The input string to parse (may contain spaces or hyphens, case-insensitive).
    /// </param>
    /// <param name="containerId">
    /// When this method returns, contains the parsed <see cref="ContainerId"/> if parsing succeeded; otherwise, null.
    /// </param>
    /// <returns>
    /// True if parsing and validation succeeded; otherwise, false.
    /// </returns>
    public static bool TryParse(string? input, out ContainerId? containerId)
    {
        containerId = null;
        if (string.IsNullOrWhiteSpace(input)) return false;
        var normalized = Normalize(input);
        if (!IsoRegex.IsMatch(normalized)) return false;
        if (!IsCheckDigitValid(normalized)) return false;
        containerId = new ContainerId(normalized);
        return true;
    }

    /// <summary>
    /// Parses the given input into a valid <see cref="ContainerId"/>.
    /// </summary>
    /// <param name="input">
    /// The input string to parse (may contain spaces or hyphens, case-insensitive).
    /// </param>
    /// <returns>
    /// A validated <see cref="ContainerId"/> instance.
    /// </returns>
    /// <exception cref="FormatException">
    /// Thrown when the input is not a valid ISO 6346 container id.
    /// </exception>
    public static ContainerId Parse(string input)
    {
        if (TryParse(input, out var id)) return id!;
        throw new FormatException($"Invalid ISO 6346 container id: '{input}'");
    }

    /// <summary>
    /// Creates a container id from owner code (3 letters), category identifier (1 letter), and a 6-digit serial number.
    /// The method computes and appends the correct check digit.
    /// </summary>
    /// <param name="ownerCode">
    /// Three-letter owner/operator code (A-Z).
    /// </param>
    /// <param name="categoryIdentifier">
    /// Equipment category identifier (single letter, typically 'U' for freight containers).
    /// </param>
    /// <param name="serialNumber">
    /// Serial number in range 0..999999 (will be zero-padded to 6 digits).
    /// </param>
    /// <returns>
    /// A validated <see cref="ContainerId"/>
    /// instance.
    /// </returns>
    public static ContainerId Create(string ownerCode, char categoryIdentifier, int serialNumber)
    {
        if (string.IsNullOrWhiteSpace(ownerCode) || ownerCode.Length != 3)
            throw new ArgumentException("Owner code must be 3 letters.", nameof(ownerCode));
        ownerCode = ownerCode.ToUpperInvariant();
        foreach (var c in ownerCode)
            if (c < 'A' || c > 'Z') throw new ArgumentException("Owner code must contain only letters A-Z.", nameof(ownerCode));

        var cat = char.ToUpperInvariant(categoryIdentifier);
        if (cat < 'A' || cat > 'Z') throw new ArgumentException("Category identifier must be a letter A-Z.", nameof(categoryIdentifier));

        if (serialNumber < 0 || serialNumber > 999999) throw new ArgumentOutOfRangeException(nameof(serialNumber), "Serial must be between 0 and 999999.");

        var serialPart = serialNumber.ToString("D6");
        var withoutCheck = ownerCode + cat + serialPart; // length 10
        var check = ComputeCheckDigit(withoutCheck);
        var full = withoutCheck + check.ToString();
        return new ContainerId(full);
    }

    /// <summary>
    /// Validates whether the given input is a valid ISO 6346 container id.
    /// </summary>
    /// <param name="input">
    /// The input string to validate (may contain spaces or hyphens, case-insensitive).
    /// </param>
    /// <returns>
    /// True if the input is a valid container id; otherwise, false.
    /// </returns>
    public static bool IsValid(string? input)
    {
        if (string.IsNullOrWhiteSpace(input)) return false;
        var normalized = Normalize(input);
        return IsoRegex.IsMatch(normalized) && IsCheckDigitValid(normalized);
    }

    /// <summary>
    /// Normalizes the input by trimming, removing spaces and hyphens, and converting to uppercase.
    /// </summary>
    /// <param name="input">
    /// The input string to normalize.
    /// </param>
    /// <returns>
    /// The normalized string.
    /// </returns>
    private static string Normalize(string input)
    {
        return input.Trim().Replace(" ", string.Empty).Replace("-", string.Empty).ToUpperInvariant();
    }

    /// <summary>
    /// Validates the check digit of the normalized container id.
    /// </summary>
    /// <param name="normalized">
    /// The normalized container id string (11 characters).
    /// </param>
    /// <returns>
    /// True if the check digit is valid; otherwise, false.
    /// </returns>
    private static bool IsCheckDigitValid(string normalized)
    {
        // normalized must be 11 chars: 4 letters + 6 digits + 1 digit
        if (normalized.Length != 11) return false;
        var withoutCheck = normalized.Substring(0, 10);
        var expected = ComputeCheckDigit(withoutCheck);
        var actualChar = normalized[10];
        if (actualChar < '0' || actualChar > '9') return false;
        var actual = actualChar - '0';
        return expected == actual;
    }

    /// <summary>
    /// Computes the check digit for the given container id without the check digit.
    /// </summary>
    /// <param name="withoutCheck">
    /// The container id string without the check digit (10 characters).
    /// </param>
    /// <returns>
    /// The computed check digit (0-9).
    /// </returns>
    /// <exception cref="ArgumentNullException">
    /// Thrown when <paramref name="withoutCheck"/> is null.
    /// </exception>
    /// <exception cref="ArgumentException">
    /// Thrown when <paramref name="withoutCheck"/> is not 10 characters long or contains invalid characters.
    /// </exception>
    private static int ComputeCheckDigit(string withoutCheck)
    {
        // mapping per ISO 6346: letters to numeric values (note skips 11,22,33 etc.)
        // A=10, B=12, C=13, D=14, E=15, F=16, G=17, H=18, I=19, J=20,
        // K=21, L=23, M=24, N=25, O=26, P=27, Q=28, R=29, S=30, T=31,
        // U=32, V=34, W=35, X=36, Y=37, Z=38
        var letterValues = new Dictionary<char, int>(26)
        {
            ['A'] = 10, ['B'] = 12, ['C'] = 13, ['D'] = 14, ['E'] = 15, ['F'] = 16, ['G'] = 17, ['H'] = 18,
            ['I'] = 19, ['J'] = 20, ['K'] = 21, ['L'] = 23, ['M'] = 24, ['N'] = 25, ['O'] = 26, ['P'] = 27,
            ['Q'] = 28, ['R'] = 29, ['S'] = 30, ['T'] = 31, ['U'] = 32, ['V'] = 34, ['W'] = 35, ['X'] = 36,
            ['Y'] = 37, ['Z'] = 38
        };

        if (withoutCheck == null) throw new ArgumentNullException(nameof(withoutCheck));
        if (withoutCheck.Length != 10) throw new ArgumentException("Input must be 10 characters (without check digit).", nameof(withoutCheck));

        long sum = 0;
        for (int pos = 0; pos < 10; pos++)
        {
            char c = withoutCheck[pos];
            int value;
            if (c >= '0' && c <= '9')
                value = c - '0';
            else
            {
                if (!letterValues.TryGetValue(c, out value)) throw new ArgumentException($"Invalid character '{c}' in container id.");
            }

            int weight = 1 << pos; // 2^pos
            sum += (long)value * weight;
        }

        var remainder = (int)(sum % 11);
        return remainder == 10 ? 0 : remainder;
    }

    /// <summary>
    /// Returns the string representation of the container id.
    /// </summary>
    /// <returns>
    /// The container id string.
    /// </returns>
    public override string ToString() => Value;

    /// <summary>
    /// Determines whether the specified object is equal to the current container id.
    /// </summary>
    /// <param name="obj">
    /// The object to compare with the current container id.
    /// </param>
    /// <returns>
    /// True if the specified object is equal to the current container id; otherwise, false.
    /// </returns>
    public override bool Equals(object? obj) => Equals(obj as ContainerId);
    /// <summary>
    /// Determines whether the specified container id is equal to the current container id.
    /// </summary>
    /// <param name="other">
    /// The container id to compare with the current container id.
    /// </param>
    /// <returns>
    /// True if the specified container id is equal to the current container id; otherwise, false.
    /// </returns>
    public bool Equals(ContainerId? other) => other is not null && string.Equals(Value, other.Value, StringComparison.Ordinal);
    
    /// <summary>
    /// Returns the hash code for the container id.
    /// </summary>
    /// <returns>
    /// The hash code.
    /// </returns>
    public override int GetHashCode() => StringComparer.Ordinal.GetHashCode(Value);

    /// <summary>
    /// Implicit conversion from ContainerId to string.
    /// </summary>
    /// <param name="id">
    /// The container id.
    /// </param>
    /// <returns>
    /// The container id string.
    /// </returns>
    public static implicit operator string(ContainerId id) => id.Value;
}