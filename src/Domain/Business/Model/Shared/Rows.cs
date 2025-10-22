namespace Domain.Model.Shared;

/// <summary>
/// Represents a number of rows with validation to ensure it is non-negative.
/// </summary>
public class Rows
{
    /// <summary>
    /// The integer value of the Rows object.
    /// </summary>
    public int Value { get; private set; }

    /// <summary>
    /// Constructor that initializes the Rows object with validation.
    /// </summary>
    /// <param name="value">
    /// the integer value to set
    /// </param>
    public Rows(int value)
    {
        if (value <= 0)
        {
            throw new ArgumentException("Rows cannot be negative or null.");
        }

        Value = value;
    }

    /// <summary>
    /// ToString override to return the rows value.
    /// </summary>
    /// <returns> The string representation of the Rows value. </returns>
    public override string ToString()
    {
        return Value.ToString();
    }
}