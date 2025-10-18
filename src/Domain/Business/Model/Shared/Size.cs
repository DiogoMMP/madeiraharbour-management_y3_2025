namespace Domain.Model.Shared;

public class Size {
    public double teuValue{ get; private set; }

    public Size(double nTeu)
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
    
    public override string ToString()
    {
        return $"{teuValue} TEU";
    }
}