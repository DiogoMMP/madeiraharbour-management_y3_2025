namespace Domain.Model.Shared;

/// <summary>
/// Represents the size of a container in TEU (Twenty-foot Equivalent Unit)
/// </summary>
public class Size {
    
    /// <summary>
    /// Size value in TEU
    /// </summary>
    public int teuValue{ get; private set; }

    /// <summary>
    /// Constructor for Size
    /// </summary>
    /// <param name="nTeu">
    /// Size in TEU (must be positive)
    /// </param>
    /// <exception cref="ArgumentException">
    /// Thrown when nTeu is not positive
    /// </exception>
    public Size(int nTeu)
    {
        try
        {
            if (nTeu > 0){ 
                teuValue = nTeu;
            }else{
                throw new ArgumentException("TEU must be a positive double.");
            }
        }
        catch (ArgumentException ex)
        {
            Console.WriteLine($"Invalid IMO: {ex.Message}");
            throw;
        }
    }
    
    /// <summary>
    /// Overrides ToString to provide a string representation of the Size
    /// </summary>
    /// <returns>
    /// A string in the format "{teuValue} TEU"
    /// </returns>
    public override string ToString()
    {
        return $"{teuValue} TEU";
    }
}