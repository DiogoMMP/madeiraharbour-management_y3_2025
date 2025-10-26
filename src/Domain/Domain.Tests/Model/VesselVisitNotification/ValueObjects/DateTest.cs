namespace Domain.Tests.Model.VesselVisitNotification.ValueObjects;

using System;
using Domain.Model.VesselVisitNotification.ValueObjects;
using Xunit;

/// <summary>
/// Unit tests for the Date value object.
/// </summary>
public class DateTest
{
    /// <summary>
    /// Tests that parsing a valid future date string returns the correct Date object.
    /// </summary>
    [Fact]
    public void TryParse_ValidFutureDate_ReturnsTrue()
    {
        var tomorrow = DateTime.Today.AddDays(1);
        var s = $"{tomorrow:dd-MM-yyyy}";
        Assert.True(Date.TryParse(s, out var d));
        Assert.NotNull(d);
        Assert.Equal(tomorrow.Day, d!.Day);
    }

    /// <summary>
    /// Tests that parsing an invalid date format throws a FormatException.
    /// </summary>
    [Fact]
    public void Parse_InvalidFormat_Throws()
    {
        Assert.Throws<FormatException>(() => Date.Parse("invalid-date"));
    }

    /// <summary>
    /// Tests that parsing a past date string returns false.
    /// </summary>
    [Fact]
    public void TryParse_PastDate_ReturnsFalse()
    {
        var past = DateTime.Today.AddDays(-1);
        var s = $"{past:dd-MM-yyyy}";
        Assert.False(Date.TryParse(s, out _));
    }

    /// <summary>
    /// Tests the ToString and IsBefore methods of the Date value object.
    /// </summary>
    [Fact]
    public void ToString_And_IsBefore_Work()
    {
        var d1 = new Date(1, 1, DateTime.Today.Year + 1);
        var d2 = new Date(2, 1, DateTime.Today.Year + 1);
        Assert.Equal("01-01-" + (DateTime.Today.Year + 1).ToString("0000"), d1.ToString());
        Assert.True(d1.IsBefore(d2));
        Assert.False(d2.IsBefore(d1));
        // properties coverage
        Assert.Equal(1, d1.DayOfYear);
        Assert.Equal(1, d1.MonthOfYear);
        Assert.Equal(DateTime.Today.Year + 1, d1.YearValue);
    }
}
