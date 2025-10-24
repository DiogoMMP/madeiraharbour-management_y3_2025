using Domain.Model.VesselVisitNotification.ValueObjects;

using DataModel.DTO;

namespace DataModel.Model;

/// <summary>
/// Persistence model for a simple Date value.
/// </summary>
public class DateModel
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
    /// Constructor for DateModel, only for persistence frameworks.
    /// </summary>
    protected DateModel() { }

    /// <summary>
    /// Constructor for DateModel from individual components.
    /// </summary>
    /// <param name="domain">
    /// The domain Date value object.
    /// </param>
    public DateModel(Date domain)
    {
        Day = domain.Day;
        Month = domain.Month;
        Year = domain.Year;
    }
}
