namespace Domain.Model.Shared;

/// <summary>
/// Represents a description with validation to ensure it meets specific criteria.
/// </summary>
public class Description
{
    /// <summary>
    /// The string value of the Description object.
    /// </summary>
    public string Value { get; private set; }

    /// <summary>
    /// Constructor that initializes the Description object with validation.
    /// </summary>
    /// <param name="value"> the string value to set </param>
    public Description(string value)
    {
        if (string.IsNullOrWhiteSpace(value))
        {
            throw new ArgumentException("Description cannot be null or empty.");
        }

        if (value.Length > 500) // Assuming a max length of 500 characters
        {
            throw new ArgumentException("Description cannot exceed 500 characters.");
        }

        Value = value;
    }

    /// <summary>
    /// ToString override to return the description value.
    /// </summary>
    /// <returns> The string value of the Description object. </returns>
    public override string ToString()
    {
        return Value;
    }
    
}