namespace Domain.Model.Shared;

/// <summary>
/// Represents a number of bays with validation to ensure it is non-negative.
/// </summary>
public class Bays
{
    /// <summary>
    /// The integer value of the Bays object.
    /// </summary>
    public int Value { get; private set; }

    /// <summary>
    /// Constructor that initializes the Bays object with validation.
    /// </summary>
    /// <param name="value">
    /// the integer value to set
    /// </param>
    public Bays(int value)
    {
        if (value <= 0)
        {
            throw new ArgumentException("Bays cannot be negative or null.");
        }

        Value = value;
    }

    /// <summary>
    /// ToString override to return the bays value.
    /// </summary>
    /// <returns> The string representation of the Bays value. </returns>
    public override string ToString()
    {
        return Value.ToString();
    }
}