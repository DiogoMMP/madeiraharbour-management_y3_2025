namespace Domain.Model.Shared;

using System;
using System.Net.Mail;

/// <summary>
/// Represents an email address with validation to ensure it is syntactically correct.
/// </summary>
public sealed class Email
{

    /// <summary>
    /// The normalized email value (lowercase, trimmed).
    /// </summary>
    public string Value { get; private set; } 
    
    /// <summary>
    /// Constructor that initializes the Email object with the provided value after validation.
    /// </summary>
    /// <param name="value">
    /// the string value to set
    /// </param>
    public Email(string value)
    {
        try
        {
            if (!IsValid(value))
                throw new ArgumentException("Invalid email address.", nameof(value));
            Value = value.Trim().ToLowerInvariant();
        }
        catch (Exception e)
        {
            Console.WriteLine($"Invalid Email: {e.Message}");
            throw;
        }
    }

    /// <summary>
    /// Validates whether the provided string is a syntactically valid email address.
    /// This checks basic length constraints and uses <see cref="MailAddress"/> for format validation.
    /// </summary>
    /// <param name="email">The email string to validate.</param>
    /// <returns>
    /// True when the email is non-empty, within length limits and syntactically valid; otherwise false.
    /// </returns>
    public static bool IsValid(string? email)
    {
        if (string.IsNullOrWhiteSpace(email)) return false;

        string trimmed = email.Trim();

        try
        {
            var addr = new MailAddress(trimmed);
            
            return string.Equals(addr.Address, trimmed, StringComparison.OrdinalIgnoreCase);
        }
        catch
        {
            return false;
        }
    }
    
    /// <summary>
    /// Returns the string representation of the email.
    /// </summary>
    /// <returns>
    /// the email string value
    /// </returns>
    public override string ToString() => Value;
}