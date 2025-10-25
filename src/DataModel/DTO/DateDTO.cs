namespace DataModel.DTO;

/// <summary>
/// Data Transfer Object representing a date.
/// </summary>
public class DateDTO
{
    /// <summary>
    /// Day of the month.
    /// </summary>
    public int Day { get; set; }
    /// <summary>
    /// Month of the year.
    /// </summary>
    public int Month { get; set; }
    /// <summary>
    /// Year.
    /// </summary>
    public int Year { get; set; }
    
    /// <summary>
    /// Parameterless constructor for serialization/deserialization
    /// </summary>
    public DateDTO() { }
    
    /// <summary>
    /// Constructor to initialize properties
    /// </summary>
    /// <param name="day">
    /// Day of the month.
    /// </param>
    /// <param name="month">
    /// Month of the year.
    /// </param>
    /// <param name="year">
    /// Year.
    /// </param>
    public DateDTO(int day, int month, int year)
    {
        Day = day;
        Month = month;
        Year = year;
    }
}