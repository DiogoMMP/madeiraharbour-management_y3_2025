using System.Globalization;

namespace Domain.Model.VesselVisitNotification.ValueObjects;

/// <summary>
/// Represents a timestamp value object.
/// The timestamp will save multiple timestamps as strings in a list.
/// Saving the date and time of various events related to the vessel visit notification.
/// </summary>
public class Timestamp
{
    /// <summary>
    /// List of timestamps representing the date and time of various events related to the vessel visit notification.
    /// </summary>
    public List<string> Timestamps { get; private set; }
    
    /// <summary>
    /// Initializes a new instance of the Timestamp class.
    /// </summary>
    public Timestamp()
    {
        Timestamps = new List<string>();
        AddTimestamp();
    }

    /// <summary>
    /// Add a new timestamp representing 'now' (UTC) to the list.
    /// </summary>
    public void Update()
    {
        AddTimestamp();
    }

    /// <summary>
    /// Appends the current UTC timestamp formatted as dd/MM/yyyy and returns the list.
    /// </summary>
    public List<string> AddTimestamp()
    {
        var now = DateTime.UtcNow.ToString("dd'/'MM'/'yyyy", CultureInfo.InvariantCulture);
        Timestamps.Add(now);
        return Timestamps;
    }
    
    public override string ToString()
    {
        return string.Join(", \n", Timestamps);
    }
}