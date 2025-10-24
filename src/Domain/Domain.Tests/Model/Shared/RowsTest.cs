namespace Domain.Tests.Model.Shared;

using Domain.Model.Shared;
using System;
using Xunit;

/// <summary>
/// Unit tests for the Rows value object.
/// </summary>
public class RowsTest
{
    /// <summary>
    /// Tests that the constructor sets the value correctly for valid input.
    /// </summary>
    [Fact]
    public void Constructor_WithValidValue_SetsValue()
    {
        var r = new Rows(5);
        Assert.Equal(5, r.Value);
    }

    /// <summary>
    /// Tests that the constructor throws an ArgumentException for non-positive input values.
    /// </summary>
    [Theory]
    [InlineData(0)]
    [InlineData(-2)]
    public void Constructor_WithNonPositiveValue_Throws(int v)
    {
        Assert.Throws<ArgumentException>(() => new Rows(v));
    }

    /// <summary>
    /// Tests that the ToString method returns the string representation of the value.
    /// </summary>
    [Fact]
    public void ToString_ReturnsValueAsString()
    {
        var r = new Rows(7);
        Assert.Equal("7", r.ToString());
    }
}

