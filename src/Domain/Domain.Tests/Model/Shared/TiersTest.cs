namespace Domain.Tests.Model.Shared;

using Domain.Model.Shared;
using System;
using Xunit;

/// <summary>
/// Unit tests for the Tiers value object.
/// </summary>
public class TiersTest
{
    /// <summary>
    /// Test constructor with valid value
    /// </summary>
    [Fact]
    public void Constructor_WithValidValue_SetsValue()
    {
        var t = new Tiers(3);
        Assert.Equal(3, t.Value);
    }

    /// <summary>
    /// Test constructor with non-positive values
    /// </summary>
    [Theory]
    [InlineData(0)]
    [InlineData(-3)]
    public void Constructor_WithNonPositiveValue_Throws(int v)
    {
        Assert.Throws<ArgumentException>(() => new Tiers(v));
    }

    /// <summary>
    /// Test ToString method
    /// </summary>
    [Fact]
    public void ToString_ReturnsValueAsString()
    {
        var t = new Tiers(5);
        Assert.Equal("5", t.ToString());
    }
}
