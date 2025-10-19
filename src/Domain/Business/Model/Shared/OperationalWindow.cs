namespace Domain.Model.Shared;

using System;
using System.Collections.Generic;
using System.Globalization;
using System.Linq;
using System.Text;

/// <summary>
/// Represents an operational weekly window (availability) for staff or resources.
/// </summary>
public class OperationalWindow : IEquatable<OperationalWindow>
{
    /// <summary>
    /// Structured representation of the weekly schedule: map DayOfWeek -> list of TimeInterval (start/end as TimeSpan).
    /// </summary>
    public Dictionary<DayOfWeek, List<TimeInterval>> Schedule { get; }

    private static readonly DayOfWeek[] WeekOrder = new[]
    {
        DayOfWeek.Monday,
        DayOfWeek.Tuesday,
        DayOfWeek.Wednesday,
        DayOfWeek.Thursday,
        DayOfWeek.Friday,
        DayOfWeek.Saturday,
        DayOfWeek.Sunday
    };

    /// <summary>
    /// Culture used for output formatting.
    /// </summary>
    private static readonly CultureInfo OutputCulture = CultureInfo.GetCultureInfo("en-EN");

    /// <summary>
    /// Private constructor to enforce the use of the factory method.
    /// </summary>
    /// <param name="schedule">
    /// Dictionary mapping DayOfWeek to list of TimeInterval.
    /// </param>
    /// <exception cref="ArgumentNullException">
    /// Thrown when the provided schedule is null.
    /// </exception>
    private OperationalWindow(Dictionary<DayOfWeek, List<TimeInterval>> schedule)
    {
        Schedule = schedule ?? throw new ArgumentNullException(nameof(schedule));
    }

    /// <summary>
    /// Creates an OperationalWindow from a map of DayOfWeek -> intervals. Validates intervals (no overlaps, within-day times).
    /// If null is provided, an empty schedule (all days n/a) is returned.
    /// </summary>
    public static OperationalWindow Create(IDictionary<DayOfWeek, IEnumerable<TimeInterval>?>? windows)
    {
        var dict = new Dictionary<DayOfWeek, List<TimeInterval>>();
        foreach (var d in WeekOrder) dict[d] = new List<TimeInterval>();

        if (windows == null) return new OperationalWindow(dict);

        foreach (var kv in windows)
        {
            var day = kv.Key;
            if (!Enum.IsDefined(typeof(DayOfWeek), day))
                throw new ArgumentException($"Invalid day key: {day}", nameof(windows));

            // Process intervals for the day
            var intervals = (kv.Value ?? Enumerable.Empty<TimeInterval>())
                .Select(i => i ?? throw new ArgumentException("Interval cannot be null", nameof(windows)))
                .OrderBy(i => i.Start)
                .ToList();

            // Validate for overlaps and adjacency if needed (we only disallow overlapping)
            for (int i = 1; i < intervals.Count; i++)
            {
                if (intervals[i - 1].End > intervals[i].Start)
                    throw new ArgumentException($"Overlapping intervals for {day}: {intervals[i - 1]} and {intervals[i]}");
            }

            dict[day] = intervals;
        }

        return new OperationalWindow(dict);
    }

    /// <summary>
    /// Returns the string representation in the requested format. Example:
    /// - Monday: from 7:00 AM to 10:00 AM; from 10:30 AM to 1:30 PM; ...
    /// - Sunday: n/a;
    /// </summary>
    public override string ToString()
    {
        var sb = new StringBuilder();
        for (int di = 0; di < WeekOrder.Length; di++)
        {
            var day = WeekOrder[di];
            var dayName = OutputCulture.DateTimeFormat.GetDayName(day);

            sb.Append("- ");
            sb.Append(dayName);
            sb.Append(": ");

            if (!Schedule.TryGetValue(day, out var intervals) || intervals.Count == 0)
            {
                sb.Append("n/a;");
            }
            else
            {
                for (int i = 0; i < intervals.Count; i++)
                {
                    sb.Append(intervals[i]);
                    sb.Append(i < intervals.Count - 1 ? "; " : ";");
                }
            }

            if (di < WeekOrder.Length - 1) sb.AppendLine();
        }

        return sb.ToString();
    }

    /// <summary>
    /// Method to check equality between two OperationalWindow instances.
    /// </summary>
    /// <param name="obj">
    /// The other object to compare with.
    /// </param>
    /// <returns>
    /// True if both instances are equal, false otherwise.
    /// </returns>
    public override bool Equals(object? obj) => Equals(obj as OperationalWindow);

    /// <summary>
    /// Checks equality between two OperationalWindow instances.
    /// </summary>
    /// <param name="other">
    /// The other OperationalWindow instance to compare with.
    /// </param>
    /// <returns>
    /// True if both instances are equal, false otherwise.
    /// </returns>
    public bool Equals(OperationalWindow? other)
    {
        if (other is null) return false;
        if (ReferenceEquals(this, other)) return true;

        foreach (var day in WeekOrder)
        {
            Schedule.TryGetValue(day, out var a);
            other.Schedule.TryGetValue(day, out var b);

            a = a ?? new List<TimeInterval>();
            b = b ?? new List<TimeInterval>();

            if (a.Count != b.Count) return false;

            for (int i = 0; i < a.Count; i++)
            {
                if (!a[i].Equals(b[i])) return false;
            }
        }

        return true;
    }

    /// <summary>
    /// Returns the hash code for the OperationalWindow instance.
    /// </summary>
    /// <returns>
    /// The hash code.
    /// </returns>
    public override int GetHashCode()
    {
        var hash = new HashCode();
        foreach (var day in WeekOrder)
        {
            hash.Add(day);
            if (Schedule.TryGetValue(day, out var list))
            {
                foreach (var iv in list)
                {
                    hash.Add(iv);
                }
            }
        }
        return hash.ToHashCode();
    }

    /// <summary>
    /// Implicit conversion from OperationalWindow to Dictionary.
    /// </summary>
    /// <param name="w">
    /// The OperationalWindow instance to convert.
    /// </param>
    /// <returns>
    /// A Dictionary mapping DayOfWeek to list of TimeInterval.
    /// </returns>
    public static implicit operator Dictionary<DayOfWeek, List<TimeInterval>>(OperationalWindow? w) =>
        w == null ? new Dictionary<DayOfWeek, List<TimeInterval>>() : new Dictionary<DayOfWeek, List<TimeInterval>>(w.Schedule);
}

/// <summary>
/// Represents a time interval with start and end times.
/// </summary>
public sealed class TimeInterval : IEquatable<TimeInterval>
{
    /// <summary>
    /// Start time of the interval as TimeSpan since midnight.
    /// </summary>
    public TimeSpan Start { get; }

    /// <summary>
    /// End time of the interval as TimeSpan since midnight.
    /// </summary>
    public TimeSpan End { get; }

    /// <summary>
    /// Culture used for output formatting.
    /// </summary>
    private static readonly CultureInfo OutputCulture = CultureInfo.GetCultureInfo("en-EN");

    /// <summary>
    /// Private constructor to enforce the use of the factory method.
    /// </summary>
    /// <param name="start">
    /// Start time as TimeSpan.
    /// </param>
    /// <param name="end">
    /// End time as TimeSpan.
    /// </param>
    private TimeInterval(TimeSpan start, TimeSpan end)
    {
        Start = start;
        End = end;
    }

    /// <summary>
    /// Create a validated TimeInterval. Times must be within [00:00, 24:00) and Start &lt; End.
    /// </summary>
    public static TimeInterval Create(TimeSpan start, TimeSpan end)
    {
        if (start < TimeSpan.Zero || start >= TimeSpan.FromDays(1))
            throw new ArgumentOutOfRangeException(nameof(start), "Start must be within the day (00:00 .. 23:59:59)." );
        if (end <= TimeSpan.Zero || end > TimeSpan.FromDays(1))
            throw new ArgumentOutOfRangeException(nameof(end), "End must be within the day (00:00 .. 24:00].");
        if (start >= end)
            throw new ArgumentException("Start must be strictly before End.");

        return new TimeInterval(start, end);
    }

    /// <summary>
    /// Helper to parse a HH:mm or H:mm string into a TimeInterval start/end pair. Throws on invalid format.
    /// </summary>
    public static TimeSpan ParseTime(string hhmm)
    {
        if (string.IsNullOrWhiteSpace(hhmm))
            throw new ArgumentNullException(nameof(hhmm));

        // Accepts 24-hour formats like "07:00" or "7:00" and also accepts optional AM/PM by using DateTime parsing.
        if (TimeSpan.TryParseExact(hhmm.Trim(), new[] { @"h\:mm", @"hh\:mm" }, CultureInfo.InvariantCulture, out var ts))
            return ts;

        if (DateTime.TryParse(hhmm.Trim(), OutputCulture, DateTimeStyles.NoCurrentDateDefault, out var dt))
            return dt.TimeOfDay;

        throw new FormatException($"Invalid time format: '{hhmm}'");
    }

    /// <summary>
    /// Returns the string representation in the format "from h:mm AM/PM to h:mm AM/PM".
    /// </summary>
    /// <returns>
    /// The string representation of the time interval.
    /// </returns>
    public override string ToString()
    {
        var startStr = DateTime.Today.Add(Start).ToString("h:mm tt", OutputCulture);
        var endStr = DateTime.Today.Add(End).ToString("h:mm tt", OutputCulture);
        return $"from {startStr} to {endStr}";
    }

    
    /// <summary>
    /// Method to check equality between two TimeInterval instances.
    /// </summary>
    /// <param name="obj">
    /// The other object to compare with.
    /// </param>
    /// <returns>
    /// True if both instances are equal, false otherwise.
    /// </returns>
    public override bool Equals(object? obj) => Equals(obj as TimeInterval);

    
    /// <summary>
    /// Checks equality between two TimeInterval instances.
    /// </summary>
    /// <param name="other">
    /// The other TimeInterval instance to compare with.
    /// </param>
    /// <returns>
    /// True if both instances are equal, false otherwise.
    /// </returns>
    public bool Equals(TimeInterval? other)
    {
        if (other is null) return false;
        if (ReferenceEquals(this, other)) return true;
        return Start == other.Start && End == other.End;
    }

    
    /// <summary>
    /// Returns the hash code for the TimeInterval instance.
    /// </summary>
    /// <returns>
    /// The hash code.
    /// </returns>
    public override int GetHashCode() => HashCode.Combine(Start, End);

    /// <summary>
    /// Equality operators
    /// </summary>
    /// <param name="l">
    /// Left TimeInterval instance.
    /// </param>
    /// <param name="r">
    /// Right TimeInterval instance.
    /// </param>
    /// <returns>
    /// True if both instances are equal, false otherwise.
    /// </returns>
    public static bool operator ==(TimeInterval? l, TimeInterval? r) => Equals(l, r);
    
    /// <summary>
    /// Inequality operators
    /// </summary>
    /// <param name="l">
    /// Left TimeInterval instance.
    /// </param>
    /// <param name="r">
    /// Right TimeInterval instance.
    /// </param>
    /// <returns>
    /// True if both instances are not equal, false otherwise.
    /// </returns>
    public static bool operator !=(TimeInterval? l, TimeInterval? r) => !Equals(l, r);
}