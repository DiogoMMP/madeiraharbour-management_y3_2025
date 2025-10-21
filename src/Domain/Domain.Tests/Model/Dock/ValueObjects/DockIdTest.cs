namespace Domain.Tests.Model.Dock.ValueObjects;

using System;
using Xunit;
using Domain.Model.Dock.ValueObjects;

/// <summary>
/// Tests for the DockId value object.
/// </summary>
public class DockIdTest
{
    /// <summary>
    /// Tests that valid inputs create a DockId with normalized value.
    /// </summary>
    [Theory]
    [InlineData("D00001", "D00001")]
    [InlineData(" d00002 ", "D00002")]
    [InlineData("d12345", "D12345")]
    public void Create_ValidInputs_ShouldReturnNormalized(string input, string expected)
    {
        var id = DockId.Create(input);
        Assert.Equal(expected, id.Value);
        Assert.Equal(expected, id.ToString());
    }

    /// <summary>
    /// Tests that null or whitespace inputs throw an ArgumentException.
    /// </summary>
    [Theory]
    [InlineData(null)]
    [InlineData("")]
    [InlineData("   ")]
    public void Create_NullOrWhitespace_ShouldThrow(string? input)
    {
        Assert.Throws<ArgumentException>(() => DockId.Create(input));
    }

    /// <summary>
    /// Tests that invalid format inputs throw an ArgumentException.
    /// </summary>
    [Theory]
    [InlineData("X00001")]
    [InlineData("D0001")]
    [InlineData("D000001")]
    [InlineData("D12A45")]
    public void Create_InvalidFormat_ShouldThrow(string input)
    {
        Assert.Throws<ArgumentException>(() => DockId.Create(input));
    }

    /// <summary>
    /// Tests equality, hash code consistency, and implicit conversion to string.
    /// </summary>
    [Fact]
    public void Equality_And_ImplicitConversion()
    {
        var a = DockId.Create("D00010");
        var b = DockId.Create(" d00010 ");

        Assert.True(a.Equals(b));
        Assert.True(a == b);
        Assert.False(a != b);

        // hash codes must be equal for equal instances
        Assert.Equal(a.GetHashCode(), b.GetHashCode());

        string asString = a; // implicit conversion
        Assert.Equal("D00010", asString);
    }
}