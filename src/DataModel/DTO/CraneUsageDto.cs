namespace DataModel.DTO;

public class CraneUsageDto
{
    public string CraneId { get; set; }
    public int WorkedHours { get; set; }
    public int UtilizationPercent { get; set; }
    public List<string> Timeline { get; set; }

    public CraneUsageDto()
    {
        CraneId = string.Empty;
        WorkedHours = 0;
        UtilizationPercent = 0;
        Timeline = new List<string>();
    }
}

