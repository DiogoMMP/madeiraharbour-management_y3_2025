namespace Domain.Tests.Model.Shared;

using Domain.Model.Shared;
using System;
using Xunit;

/// <summary>
/// Tests for the Description value object.
/// </summary>
public class DescriptionTest
{
    /// <summary>
    /// Tests that the constructor sets the value correctly for valid input.
    /// </summary>
    [Fact]
    public void Constructor_WithValidValue_SetsValue()
    {
        var d = new Description("Valid description");
        Assert.Equal("Valid description", d.Value);
        Assert.Equal("Valid description", d.ToString());
    }

    /// <summary>
    /// Tests that the constructor throws an exception for null or whitespace input.
    /// </summary>
    [Fact]
    public void Constructor_WithNullOrWhiteSpace_Throws()
    {
        Assert.Throws<ArgumentException>(() => new Description(null!));
        Assert.Throws<ArgumentException>(() => new Description("   "));
    }

    /// <summary>
    /// Tests that the constructor throws an exception for input that exceeds the maximum length.
    /// </summary>
    [Fact]
    public void Constructor_WithTooLong_Throws()
    {
        var longStr = new string('a', 501);
        Assert.Throws<ArgumentException>(() => new Description(longStr));
    }

    /// <summary>
    /// Tests that the ToString method returns the correct string representation.
    /// </summary>
    [Fact]
    public void ToString_FormatsCorrectly()
    {
        var d = new Description("Sample description");
        Assert.Equal("Sample description", d.ToString());
    }
}

