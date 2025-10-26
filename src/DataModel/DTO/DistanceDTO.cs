namespace DataModel.DTO;

public class DistanceDto
{
    public decimal Meters { get; set; }

    public DistanceDto() { }

    public DistanceDto(decimal meters) => Meters = meters;
}

