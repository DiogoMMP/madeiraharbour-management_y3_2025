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
    /// Tests that the constructor receives null or whitespace and writes to console.
    /// </summary>
    [Theory]
    [InlineData(null)]
    [InlineData("")]
    [InlineData("   ")]
    public void Constructor_WithNullOrWhitespace_Throws(string v)
    {
        var consoleOutput = new System.IO.StringWriter();
        Console.SetOut(consoleOutput);

        var n = new Name(v);

        Assert.Contains("Invalid Name", consoleOutput.ToString());
    }

    /// <summary>
    /// Tests that the constructor receives a name with digits and writes to console.
    /// </summary>
    [Fact]
    public void Constructor_WithDigits_Throws()
    {
        var consoleOutput = new System.IO.StringWriter();
        Console.SetOut(consoleOutput);

        var n = new Name("John123");

        Assert.Contains("Invalid Name", consoleOutput.ToString());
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

