namespace Domain.Tests.Model.Shared;

using Domain.Model.Shared;
using System;
using System.Collections.Generic;
using Xunit;

/// <summary>
/// Unit tests for the OperationalWindow and TimeInterval classes.
/// </summary>
public class OperationalWindowTest
{
    /// <summary>
    /// Tests creating TimeInterval with valid and invalid inputs.
    /// </summary>
    [Fact]
    public void TimeInterval_Create_ValidAndInvalid()
    {
        var t = TimeInterval.Create(TimeSpan.FromHours(7), TimeSpan.FromHours(10));
        Assert.Equal(TimeSpan.FromHours(7), t.Start);
        Assert.Equal(TimeSpan.FromHours(10), t.End);

        Assert.Throws<ArgumentException>(() => TimeInterval.Create(TimeSpan.FromHours(8), TimeSpan.FromHours(8)));
        Assert.Throws<ArgumentOutOfRangeException>(() => TimeInterval.Create(TimeSpan.FromDays(-1), TimeSpan.FromHours(1)));
    }

    /// <summary>
    /// Tests parsing time strings into TimeSpan objects.
    /// </summary>
    [Fact]
    public void ParseTime_ValidAndInvalid()
    {
        var ts1 = TimeInterval.ParseTime("7:00");
        var ts2 = TimeInterval.ParseTime("07:00");
        Assert.Equal(TimeSpan.FromHours(7), ts1);
        Assert.Equal(TimeSpan.FromHours(7), ts2);
        Assert.Throws<FormatException>(() => TimeInterval.ParseTime("25:00"));
    }

    /// <summary>
    /// Tests creating OperationalWindow with null and valid intervals.
    /// </summary>
    [Fact]
    public void Create_OperationalWindow_NullAndWithIntervals()
    {
        var wNull = OperationalWindow.Create(null);
        var s = wNull.ToString();
        Assert.Contains("Monday", s);
        Assert.Contains("n/a", s);

        var monday = new List<TimeInterval> { TimeInterval.Create(TimeSpan.FromHours(7), TimeSpan.FromHours(10)) };
        var dict = new Dictionary<DayOfWeek, IEnumerable<TimeInterval>> { [DayOfWeek.Monday] = monday };
        var w = OperationalWindow.Create(dict);
        var outStr = w.ToString();
        Assert.Contains("Monday", outStr);
        Assert.Contains("from", outStr);
    }

    /// <summary>
    /// Tests that creating OperationalWindow with overlapping intervals throws an exception.
    /// </summary>
    [Fact]
    public void Create_OperationalWindow_WithOverlappingIntervals_Throws()
    {
        var list = new List<TimeInterval>
        {
            TimeInterval.Create(TimeSpan.FromHours(7), TimeSpan.FromHours(10)),
            TimeInterval.Create(TimeSpan.FromHours(9), TimeSpan.FromHours(12))
        };
        var dict = new Dictionary<DayOfWeek, IEnumerable<TimeInterval>> { [DayOfWeek.Monday] = list };
        Assert.Throws<ArgumentException>(() => OperationalWindow.Create(dict));
    }

    /// <summary>
    /// Tests equality of two OperationalWindow instances with the same intervals.
    /// </summary>
    [Fact]
    public void OperationalWindow_Equality_Works()
    {
        var list = new List<TimeInterval> { TimeInterval.Create(TimeSpan.FromHours(7), TimeSpan.FromHours(10)) };
        var d1 = new Dictionary<DayOfWeek, IEnumerable<TimeInterval>> { [DayOfWeek.Monday] = list };
        var a = OperationalWindow.Create(d1);
        var b = OperationalWindow.Create(d1);
        Assert.Equal(a, b);
    }

    /// <summary>
    /// Tests the ToString format of TimeInterval.
    /// </summary>
    [Fact]
    public void TimeInterval_ToString_FormatContainsFromAndToAndAmPm()
    {
        var t = TimeInterval.Create(TimeSpan.FromHours(7), TimeSpan.FromHours(10));
        var s = t.ToString();
        Assert.StartsWith("from ", s, StringComparison.OrdinalIgnoreCase);
        Assert.Contains(" to ", s, StringComparison.OrdinalIgnoreCase);
        // Using en-EN culture; expect AM/PM designator present
        Assert.Contains("AM", s, StringComparison.OrdinalIgnoreCase);
    }

    /// <summary>
    /// Tests equality operators for TimeInterval.
    /// </summary>
    [Fact]
    public void TimeInterval_EqualityOperators_Work()
    {
        var a = TimeInterval.Create(TimeSpan.FromHours(7), TimeSpan.FromHours(10));
        var b = TimeInterval.Create(TimeSpan.FromHours(7), TimeSpan.FromHours(10));
        var c = TimeInterval.Create(TimeSpan.FromHours(8), TimeSpan.FromHours(9));

        Assert.True(a == b);
        Assert.False(a != b);
        Assert.False(a == c);
        Assert.True(a != c);

        Assert.True(a.Equals(b));
        Assert.False(a.Equals(c));
    }

    /// <summary>
    /// Tests the ToString format of OperationalWindow.
    /// </summary>
    [Fact]
    public void OperationalWindow_ToString_IncludesDayNamesAndIntervals()
    {
        var list = new List<TimeInterval> { TimeInterval.Create(TimeSpan.FromHours(7), TimeSpan.FromHours(10)) };
        var d = new Dictionary<DayOfWeek, IEnumerable<TimeInterval>> { [DayOfWeek.Monday] = list };
        var w = OperationalWindow.Create(d);
        var s = w.ToString();

        Assert.Contains("Monday", s);
        Assert.Contains("from", s);
        Assert.DoesNotContain("undefined", s, StringComparison.OrdinalIgnoreCase);
    }

    /// <summary>
    /// Tests implicit conversion from OperationalWindow to Dictionary.
    /// </summary>
    [Fact]
    public void OperationalWindow_ImplicitConversion_ToDictionary_Works()
    {
        var list = new List<TimeInterval> { TimeInterval.Create(TimeSpan.FromHours(7), TimeSpan.FromHours(10)) };
        var d = new Dictionary<DayOfWeek, IEnumerable<TimeInterval>> { [DayOfWeek.Monday] = list };
        var w = OperationalWindow.Create(d);

        Dictionary<DayOfWeek, List<TimeInterval>> dict = w; // implicit
        Assert.True(dict.ContainsKey(DayOfWeek.Monday));
        Assert.Single(dict[DayOfWeek.Monday]);
    }

    /// <summary>
    /// Tests that GetHashCode returns the same value for equal OperationalWindow objects.
    /// </summary>
    [Fact]
    public void OperationalWindow_GetHashCode_ConsistentForEqualObjects()
    {
        var list = new List<TimeInterval> { TimeInterval.Create(TimeSpan.FromHours(7), TimeSpan.FromHours(10)) };
        var d = new Dictionary<DayOfWeek, IEnumerable<TimeInterval>> { [DayOfWeek.Monday] = list };
        var a = OperationalWindow.Create(d);
        var b = OperationalWindow.Create(d);

        Assert.Equal(a.GetHashCode(), b.GetHashCode());
    }

    /// <summary>
    /// Tests equality comparisons of OperationalWindow with null and different instances.
    /// </summary>
    [Fact]
    public void OperationalWindow_Equals_NullAndDifferent_ReturnsExpected()
    {
        var listA = new List<TimeInterval> { TimeInterval.Create(TimeSpan.FromHours(7), TimeSpan.FromHours(10)) };
        var dictA = new Dictionary<DayOfWeek, IEnumerable<TimeInterval>> { [DayOfWeek.Monday] = listA };
        var a = OperationalWindow.Create(dictA);

        // Compare with null
        Assert.False(a.Equals(null));
        Assert.False(a == null);
        Assert.True(a != null);

        // Compare with a different schedule
        var listB = new List<TimeInterval> { TimeInterval.Create(TimeSpan.FromHours(8), TimeSpan.FromHours(9)) };
        var dictB = new Dictionary<DayOfWeek, IEnumerable<TimeInterval>> { [DayOfWeek.Monday] = listB };
        var b = OperationalWindow.Create(dictB);

        Assert.False(a.Equals(b));
        Assert.False(a == b);
        Assert.True(a != b);

        // object.Equals should also reflect inequality
        object ao = a;
        object bo = b;
        Assert.False(ao.Equals(bo));
    }
}
