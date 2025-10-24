// ...existing code...

using System;
using Domain.Model.PhysicalResource.ValueObjects;
using Xunit;

namespace Domain.Tests.Model.PhysicalResource.ValueObjects;

/// <summary>
/// Tests for the SetupTime value object.
/// </summary>
public class SetupTimeTest
{
    /// <summary>
    /// Constructor with seconds should set Seconds property.
    /// </summary>
    [Fact]
    public void Constructor_SetsSeconds()
    {
        var s = new SetupTime(90);
        Assert.Equal(90, s.Seconds);
        Assert.Equal(1.5, s.Minutes, 6);
    }

    /// <summary>
    /// FromMinutes with integer minutes sets seconds correctly.
    /// </summary>
    [Fact]
    public void FromMinutes_Int_CalculatesSeconds()
    {
        var s = SetupTime.FromMinutes(2);
        Assert.Equal(120, s.Seconds);
    }

    /// <summary>
    /// FromMinutes with fractional minutes rounds to nearest second.
    /// </summary>
    [Fact]
    public void FromMinutes_Fractional_Rounds()
    {
        var s = SetupTime.FromMinutes(1.5); // 90 seconds
        Assert.Equal(90, s.Seconds);
    }

    /// <summary>
    /// FromHours with fractional hours rounds correctly.
    /// </summary>
    [Fact]
    public void FromHours_Fractional_Rounds()
    {
        var s = SetupTime.FromHours(0.5); // 1800 seconds
        Assert.Equal(1800, s.Seconds);
    }

    /// <summary>
    /// Negative values should throw ArgumentException.
    /// </summary>
    [Theory]
    [InlineData(-1)]
    public void NegativeValues_Throw(int seconds)
    {
        Assert.Throws<ArgumentException>(() => new SetupTime(seconds));
    }

    /// <summary>
    /// ToReadableString produces expected formats for seconds, minutes and hours.
    /// </summary>
    [Fact]
    public void ToReadableString_FormatsCorrectly()
    {
        var s1 = new SetupTime(45);
        Assert.Equal("45 s", s1.ToReadableString());

        var s2 = new SetupTime(120);
        Assert.Equal("2 min", s2.ToReadableString());

        var s3 = new SetupTime(3661); // 1 h 1 min 1 s
        Assert.Equal("1 h 1 min 1 s", s3.ToReadableString());
    }
}