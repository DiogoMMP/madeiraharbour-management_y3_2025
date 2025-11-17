namespace Domain.Model.ShippingAgentRepresentative.ValueObjects;

using System;

/// <summary>
/// Represents the unique identifier for a Shipping Agent Representative.
/// </summary>
public class ShippingAgentRepresentativeId
{
    /// <summary>
    /// The string value of the ShippingAgentRepresentativeId object.
    /// </summary>
    public string? Value { get; private set; }

    /// <summary>
    /// Constructor that initializes the ShippingAgentRepresentativeId object with the provided value after validation.
    /// </summary>
    /// <param name="value">
    /// the string value to set
    /// </param> 
    public ShippingAgentRepresentativeId(string value)
    {
        // Validate and throw on invalid input so callers (controllers/services) can handle it.
        IsValid(value);
        Value = value;
    }

    /// <summary>
    /// Returns true if the provided string is a valid GUID in canonical 'D' format (8-4-4-4-12).
    /// Example: 3217dec2-c766-4100-be20-f4d999e60b70
    /// </summary>
    public bool IsGuid(string s) => !string.IsNullOrWhiteSpace(s) && Guid.TryParseExact(s, "D", out _);

    /// <summary>
    /// Validates the candidate string to ensure it is a non-empty GUID in canonical 'D' format.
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
            throw new ArgumentException("ShippingAgentRepresentativeId cannot be null or empty.", nameof(candidate));
        if (!IsGuid(candidate))
            throw new ArgumentException("ShippingAgentRepresentativeId must be a valid GUID in format 'xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx'.", nameof(candidate));
        return true;
    }

    /// <summary>
    /// Updates the value of the ShippingAgentRepresentativeId object after validating the new value.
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
            Console.WriteLine($"Invalid ShippingAgentRepresentativeId: {ex.Message}");
            throw;
        }
    }


    /// <summary>
    /// Returns the string representation of the ShippingAgentRepresentativeId object.
    /// </summary>
    /// <returns>
    /// the string value
    /// </returns> 
    public override string? ToString() => Value;
    
}