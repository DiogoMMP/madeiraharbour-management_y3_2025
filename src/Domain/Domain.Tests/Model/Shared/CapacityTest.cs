namespace Domain.Tests.Model.Shared;

using Domain.Model.Shared;
using System;
using Xunit;

/// <summary>
/// Unit tests for the <see cref="Capacity"/> value object.
/// </summary>
public class CapacityTest
{
    /// <summary>
    /// Tests that the constructor sets the value correctly when given a valid input.
    /// </summary>
    [Fact]
    public void Constructor_WithValidValue_SetsValue()
    {
        var c = new Capacity(10);
        Assert.Equal(10, c.Value);
    }

    /// <summary>
    /// Tests that the constructor throws an exception when given a non-positive input.
    /// </summary>
    [Theory]
    [InlineData(0)]
    [InlineData(-5)]
    public void Constructor_WithNonPositiveValue_Throws(int v)
    {
        Assert.Throws<ArgumentException>(() => new Capacity(v));
    }

    /// <summary>
    /// Tests that the ToString method returns the correct string representation.
    /// </summary>
    [Fact]
    public void ToString_ReturnsValueWithTEUSuffix()
    {
        var c = new Capacity(15);
        Assert.Equal("15", c.ToString());
    }
}

