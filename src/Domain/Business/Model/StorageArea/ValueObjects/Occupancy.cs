namespace Domain.Model.StorageArea.ValueObjects;

/// <summary>
/// Represents the size of a container in TEU (Twenty-foot Equivalent Unit)
/// </summary>
public class Ocuppancy {
    
    /// <summary>
    /// Size value in TEU
    /// </summary>
    public int Value{ get; private set; }

    /// <summary>
    /// Constructor for Size
    /// </summary>
    /// <param name="nTeu">
    /// Size in TEU (must be non-negative)
    /// </param>
    /// <exception cref="ArgumentException">
    /// Thrown when nTeu is negative
    /// </exception>
    public Ocuppancy(int nTeu)
    {
        if (nTeu < 0)
            throw new ArgumentException("TEU must be a non-negative integer.");

        Value = nTeu;
    }
    
    /// <summary>
    /// Overrides ToString to provide a string representation of the Size
    /// </summary>
    /// <returns>
    /// A string in the format "{teuValue} TEU"
    /// </returns>
    public override string ToString()
    {
        return $"{Value} TEU";
    }
}