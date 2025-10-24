using System;
using Domain.Model.Shared;

namespace Domain.Tests.Model.Shared;

using Xunit;

/// <summary>
/// Tests for the Name value object.
/// </summary>
public class NameTest
{
    /// <summary>
    /// Tests that the constructor sets the value correctly when given a valid name.
    /// </summary>
    [Fact]
    public void Constructor_WithValidValue_SetsValue()
    {
        var n = new Name("Ricardo");
        Assert.Equal("Ricardo", n.Value);
    }

    /// <summary>
    /// Tests that the constructor throws an ArgumentException when given null or whitespace.
    /// </summary>
    [Theory]
    [InlineData(null)]
    [InlineData("")]
    [InlineData("   ")]
    public void Constructor_WithNullOrWhitespace_Throws(string v)
    {
        Assert.Throws<ArgumentException>(() => new Name(v!));
    }

    /// <summary>
    /// Tests that the constructor throws an ArgumentException when the name contains digits.
    /// </summary>
    [Fact]
    public void Constructor_WithDigits_Throws()
    {
        Assert.Throws<ArgumentException>(() => new Name("Joao1"));
    }

    /// <summary>
    /// Tests that the Update method changes the value when given a valid name.
    /// </summary>
    [Fact]
    public void Update_WithValidValue_Changes()
    {
        var n = new Name("Ana");
        n.Update("Maria");
        Assert.Equal("Maria", n.Value);
    }

    /// <summary>
    /// Tests that the Update method throws an ArgumentException and does not change the value when given an invalid name.
    /// </summary>
    [Fact]
    public void Update_WithInvalidValue_ThrowsAndDoesNotChange()
    {
        var n = new Name("Ana");
        Assert.Throws<ArgumentException>(() => n.Update("123"));
        Assert.Equal("Ana", n.Value);
    }
    
    /// <summary>
    /// Tests that the ToString method returns the correct string representation of the Name object.
    /// </summary>
    [Fact]
    public void ToString_ReturnsValue()
    {
        var n = new Name("Carlos");
        Assert.Equal("Carlos", n.ToString());
    }
}

