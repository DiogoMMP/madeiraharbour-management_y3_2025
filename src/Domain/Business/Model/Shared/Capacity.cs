namespace Domain.Model.Shared;

/// <summary>
/// Represents a capacity with validation to ensure it is non-negative.
/// </summary>
public class Capacity
{
    /// <summary>
    /// The integer value of the Capacity object.
    /// </summary>
    public int Value { get; private set; }

    /// <summary>
    /// Constructor that initializes the Capacity object with validation.
    /// </summary>
    /// <param name="value">
    /// the integer value to set
    /// </param>
    public Capacity(int value)
    {
        if (value <= 0)
        {
            throw new ArgumentException("Capacity cannot be negative or null.");
        }

        Value = value;
    }

    /// <summary>
    /// ToString override to return the capacity value.
    /// </summary>
    /// <returns> The string representation of the Capacity value. </returns>   
    public override string ToString()
    {
        return Value.ToString();
    }
    
}