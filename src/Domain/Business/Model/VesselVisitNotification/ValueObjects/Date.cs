namespace Domain.Model.VesselVisitNotification.ValueObjects;

/// <summary>
/// Represents a date value object.
/// </summary>
public class Date
{
    /// <summary>
    /// Day of the month that the event occurs.
    /// </summary>
    public int Day { get; private set; }
    
    /// <summary>
    /// Month of the year that the event occurs.
    /// </summary>
    public int Month { get; private set; }
    
    /// <summary>
    /// Year that the event occurs.
    /// </summary>
    public int Year { get; private set; }
    
    /// <summary>
    /// Initializes a new instance of the Date class.
    /// </summary>
    /// <param name="day">
    /// Day of the month that the event occurs.
    /// </param>
    /// <param name="month">
    /// Month of the year that the event occurs.
    /// </param>
    /// <param name="year">
    /// Year that the event occurs.
    /// </param>
    public Date(int day, int month, int year)
    {
        Day = day;
        Month = month;
        Year = year;
    }

    /// <summary>
    /// Parses a date string in the format "DD-MM-YYYY" and returns a Date object.
    /// Ensures the parsed date is today or in the future (not before today).
    /// </summary>
    /// <param name="date">Date string in DD-MM-YYYY</param>
    /// <returns>Date value object</returns>
    /// <exception cref="FormatException"></exception>
    public static Date Parse(string date)
    {
        if (!TryParse(date, out var result))
            throw new FormatException("Invalid date format or date is before today. Expected format: DD-MM-YYYY and date must be today or later.");

        return result!;
    }

    /// <summary>
    /// Tries to parse a date string in the format "DD-MM-YYYY" into a Date object.
    /// Returns false instead of throwing on invalid input.
    /// </summary>
    public static bool TryParse(string date, out Date? result)
    {
        result = null;

        if (!VerifyDateFormat(date, out var day, out var month, out var year)) return false;

        
        if (!VerifyDateLimitations(year, month, day)) return false;

        result = new Date(day, month, year);
        return true;
    }

    /// <summary>
    /// Verifies that the provided day, month, and year form a valid date that is today or in the future.
    /// </summary>
    /// <param name="year">
    /// The year component of the date.
    /// </param>
    /// <param name="month">
    /// The month component of the date.
    /// </param>
    /// <param name="day">
    /// The day component of the date.
    /// </param>
    /// <returns>
    /// True if the date is valid and not before today; otherwise, false.
    /// </returns>
    private static bool VerifyDateLimitations(int year, int month, int day)
    {
        int maxDay;
        try
        {
            maxDay = DateTime.DaysInMonth(year, month);
        }
        catch
        {
            return false;
        }

        if (day < 1 || day > maxDay)
            return false;

        DateTime parsed;
        try
        {
            parsed = new DateTime(year, month, day);
        }
        catch
        {
            return false;
        }

        if (parsed.Date < DateTime.Today)
            return false;
        return true;
    }

    /// <summary>
    /// Verifies that the date string is in the correct format "DD-MM-YYYY" and extracts day, month, and year.
    /// </summary>
    /// <param name="date">
    /// The date string to verify.
    /// </param>
    /// <param name="day">
    /// The extracted day.
    /// </param>
    /// <param name="month">
    /// The extracted month.
    /// </param>
    /// <param name="year">
    /// The extracted year.
    /// </param>
    /// <returns>
    /// True if the date string is in the correct format; otherwise, false.
    /// </returns>
    private static bool VerifyDateFormat(string date, out int day, out int month, out int year)
    {
        if (string.IsNullOrWhiteSpace(date))
        {
            day = 0;
            month = 0;
            year = 0;
            return false;
        }

        var parts = date.Split('-');

        if (parts.Length != 3 || parts[0].Length != 2 || parts[1].Length != 2 || parts[2].Length != 4)
        {
            day = 0;
            month = 0;
            year = 0;
            return false;
        }

        if (!parts.All(p => p.All(char.IsDigit)))
        {
            day = 0;
            month = 0;
            year = 0;
            return false;
        }

        if (!int.TryParse(parts[0], out day) ||
            !int.TryParse(parts[1], out month) ||
            !int.TryParse(parts[2], out year))
        {
            month = 0;
            year = 0;
            return false;
        }
        
        return true;
    }

    /// <summary>
    /// Returns the date formatted as DD-MM-YYYY.
    /// </summary>
    public override string ToString() => $"{Day:00}-{Month:00}-{Year:0000}";
    
    /// <summary>
    /// Gets the day of the year.
    /// </summary>
    public int DayOfYear => Day;
    
    /// <summary>
    /// Gets the month of the year.
    /// </summary>
    public int MonthOfYear => Month;
    
    /// <summary>
    /// Gets the year value.
    /// </summary>
    public int YearValue => Year;

    public bool IsBefore(Date date)
    {
        if (Year < date.Year) return true;
        if (Year == date.Year && Month < date.Month) return true;
        if (Year == date.Year && Month == date.Month && Day < date.Day) return true;
        return false;
    }
}