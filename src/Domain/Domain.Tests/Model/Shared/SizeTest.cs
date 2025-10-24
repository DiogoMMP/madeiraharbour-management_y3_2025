namespace Domain.Tests.Model.Shared;

using Domain.Model.Shared;
using System;
using Xunit;

/// <summary>
/// Unit tests for the Size value object.
/// </summary>
public class SizeTest
{
    /// <summary>
    /// Tests that the constructor sets the value and ToString correctly for a valid input.
    /// </summary>
    [Fact]
    public void Constructor_WithValidValue_SetsValueAndToString()
    {
        var s = new Size(2);
        Assert.Equal("2 TEU", s.ToString());
    }

    /// <summary>
    /// Tests that the constructor throws an ArgumentException for non-positive inputs.
    /// </summary>
    [Theory]
    [InlineData(0)]
    [InlineData(-1)]
    public void Constructor_WithNonPositive_Throws(int v)
    {
        Assert.Throws<ArgumentException>(() => new Size(v));
    }
}

