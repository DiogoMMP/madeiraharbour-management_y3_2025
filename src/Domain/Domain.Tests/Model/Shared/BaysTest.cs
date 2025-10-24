namespace Domain.Tests.Model.Shared;

using Domain.Model.Shared;
using System;
using Xunit;

/// <summary>
/// Unit tests for the <see cref="Bays"/> value object.
/// </summary>
public class BaysTest
{
    /// <summary>
    /// Tests that the constructor sets the value correctly for valid input.
    /// </summary>
    [Fact]
    public void Constructor_WithValidValue_SetsValue()
    {
        var b = new Bays(3);
        Assert.Equal(3, b.Value);
    }

    /// <summary>
    /// Tests that the constructor throws an ArgumentException for non-positive input values.
    /// </summary>
    [Theory]
    [InlineData(0)]
    [InlineData(-1)]
    public void Constructor_WithNonPositiveValue_Throws(int v)
    {
        Assert.Throws<ArgumentException>(() => new Bays(v));
    }

    /// <summary>
    /// Tests that the ToString method returns the correct string representation.
    /// </summary>
    [Fact]
    public void ToString_ReturnsCorrectFormat()
    {
        var b = new Bays(4);
        Assert.Equal("4", b.ToString());
    }
}
