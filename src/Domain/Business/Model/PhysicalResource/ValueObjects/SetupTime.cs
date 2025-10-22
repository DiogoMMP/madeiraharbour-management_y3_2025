namespace Domain.Model.PhysicalResource.ValueObjects;

/// <summary>
/// Represents the setup time required for a Physical Resource.
/// Internally stores the time in seconds (system-wide rule). For input/output
/// convenience there are factory methods accepting minutes/hours and helper properties
/// that return user-friendly representations.
/// </summary>
public sealed class SetupTime
{
    /// <summary>
    /// Time stored internally in seconds.
    /// </summary>
    public int Seconds { get; }

    /// <summary>
    /// Duration in minutes (may be fractional) for display purposes.
    /// </summary>
    public double Minutes => Seconds / 60.0;

    /// <summary>
    /// Duration in hours (may be fractional) for display purposes.
    /// </summary>
    public double Hours => Seconds / 3600.0;

    /// <summary>
    /// Create a SetupTime from seconds. Use this constructor when the unit is already seconds.
    /// </summary>
    /// <param name="seconds">Non-negative number of seconds.</param>
    public SetupTime(int seconds)
    {
        if (seconds < 0)
            throw new ArgumentException("SetupTime cannot be negative.", nameof(seconds));

        Seconds = seconds;
    }

    /// <summary>
    /// Factory to create a SetupTime from whole minutes.
    /// </summary>
    /// <param name="minutes">Non-negative whole minutes.</param>
    public static SetupTime FromMinutes(int minutes)
    {
        if (minutes < 0) throw new ArgumentException("Minutes cannot be negative.", nameof(minutes));
        checked
        {
            return new SetupTime(minutes * 60);
        }
    }

    /// <summary>
    /// Factory to create a SetupTime from fractional minutes (double). Rounds to nearest second.
    /// </summary>
    /// <param name="minutes">Non-negative minutes, can be fractional.</param>
    public static SetupTime FromMinutes(double minutes)
    {
        if (minutes < 0) throw new ArgumentException("Minutes cannot be negative.", nameof(minutes));
        var seconds = (int)Math.Round(minutes * 60);
        return new SetupTime(seconds);
    }

    /// <summary>
    /// Factory to create a SetupTime from whole hours.
    /// </summary>
    /// <param name="hours">Non-negative whole hours.</param>
    public static SetupTime FromHours(int hours)
    {
        if (hours < 0) throw new ArgumentException("Hours cannot be negative.", nameof(hours));
        checked
        {
            return new SetupTime(hours * 3600);
        }
    }

    /// <summary>
    /// Factory to create a SetupTime from fractional hours (double). Rounds to nearest second.
    /// </summary>
    /// <param name="hours">Non-negative hours, can be fractional.</param>
    public static SetupTime FromHours(double hours)
    {
        if (hours < 0) throw new ArgumentException("Hours cannot be negative.", nameof(hours));
        var seconds = (int)Math.Round(hours * 3600);
        return new SetupTime(seconds);
    }

    /// <summary>
    /// Returns a user-friendly representation like "1 h 2 min 30 s", "2 min 30 s" or "45 s".
    /// </summary>
    public string ToReadableString()
    {
        if (Seconds < 60) return $"{Seconds} s";
        if (Seconds < 3600)
        {
            var mins = Seconds / 60;
            var secs = Seconds % 60;
            return secs == 0 ? $"{mins} min" : $"{mins} min {secs} s";
        }

        var hours = Seconds / 3600;
        var remainder = Seconds % 3600;
        var minutes = remainder / 60;
        var seconds = remainder % 60;

        if (minutes == 0 && seconds == 0) return $"{hours} h";
        if (seconds == 0) return $"{hours} h {minutes} min";
        return $"{hours} h {minutes} min {seconds} s";
    }

    public override bool Equals(object? obj) =>
        obj is SetupTime other && Seconds == other.Seconds;

    public override int GetHashCode() => Seconds.GetHashCode();

    public override string ToString() => ToReadableString();
}
