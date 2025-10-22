namespace Domain.Model.Shared;

/// <summary>
/// Represents a number of tiers with validation to ensure it is non-negative.
/// </summary>
public class Tiers
{
    /// <summary>
    /// The integer value of the Tiers object.
    /// </summary>
    public int Value { get; private set; }

    /// <summary>
    /// Constructor that initializes the Tiers object with validation.
    /// </summary>
    /// <param name="value">
    /// the integer value to set
    /// </param>
    public Tiers(int value)
    {
        if (value <= 0)
        {
            throw new ArgumentException("Tiers cannot be negative or null.");
        }

        Value = value;
    }

    /// <summary>
    /// ToString override to return the tiers value.
    /// </summary>
    /// <returns> The string representation of the Tiers value. </returns>
    public override string ToString()
    {
        return Value.ToString();
    }
    
}