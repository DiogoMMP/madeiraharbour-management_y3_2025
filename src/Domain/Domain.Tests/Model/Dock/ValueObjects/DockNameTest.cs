namespace Domain.Tests.Model.Dock.ValueObjects;

using System;
using Xunit;
using Domain.Model.Dock.ValueObjects;

/// <summary>
/// Unit tests for the DockName value object.
/// </summary>
public class DockNameTest
{
    /// <summary>
    /// Tests the creation of a valid DockName.
    /// </summary>
    [Fact]
    public void Create_Valid_ShouldTrimAndReturnValue()
    {
        var n = DockName.Create("  Main Dock  ");
        Assert.Equal("Main Dock", n.Value);
        Assert.Equal("Main Dock", n.ToString());
    }

    /// <summary>
    /// Tests that creating a DockName with null or whitespace throws an exception.
    /// </summary>
    [Theory]
    [InlineData(null)]
    [InlineData("")]
    [InlineData("   ")]
    public void Create_NullOrWhiteSpace_ShouldThrow(string? input)
    {
        Assert.Throws<ArgumentException>(() => DockName.Create(input));
    }

    /// <summary>
    /// Tests that creating a DockName that exceeds the maximum length throws an exception.
    /// </summary>
    [Fact]
    public void Create_TooLong_ShouldThrow()
    {
        var longName = new string('a', 101);
        Assert.Throws<ArgumentException>(() => DockName.Create(longName));
    }

    /// <summary>
    /// Tests the creation of a DockName with the maximum allowed length.
    /// </summary>
    [Fact]
    public void Create_MaxLength100_ShouldSucceed()
    {
        var name = new string('b', 100);
        var dn = DockName.Create(name);
        Assert.Equal(name, dn.Value);
    }

    /// <summary>
    /// Tests equality, hash code, and implicit conversion of DockName.
    /// </summary>
    [Fact]
    public void Equality_HashCode_And_ImplicitConversion()
    {
        var a = DockName.Create("Pier");
        var b = DockName.Create("Pier");

        Assert.True(a.Equals(b));
        Assert.True(a == b);
        Assert.False(a != b);
        Assert.Equal(a.GetHashCode(), b.GetHashCode());

        string asString = a; // implicit conversion
        Assert.Equal("Pier", asString);
    }
}