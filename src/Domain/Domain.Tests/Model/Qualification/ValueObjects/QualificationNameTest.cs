using System;
using Xunit;
using Domain.Model.Qualification.ValueObjects;

namespace Domain.Tests.Model.Qualification.ValueObjects;

public class QualificationNameTest
{
    /// <summary>
    /// Check if the constructor initializes properties correctly with valid input.
    /// </summary>
    [Fact]
    public void Constructor_WithLetters_SetsValue()
    {
        var name = new QualificationName("Computer Science");
        Assert.Equal("Computer Science", name.ToString());
        Assert.Equal("Computer Science", name.Value);
    }

    /// <summary>
    /// Check if the constructor throws an ArgumentException when the input contains digits.
    /// </summary>
    [Fact]
    public void Constructor_WithDigits_ThrowsArgumentException()
    {
        Assert.Throws<ArgumentException>(() => new QualificationName("Math101"));
    }

    /// <summary>
    /// Chcek if the constructor throws an ArgumentException when the input is empty or whitespace.
    /// </summary>
    [Fact]
    public void Constructor_WithEmptyOrWhitespace_ThrowsArgumentException()
    {
        Assert.Throws<ArgumentException>(() => new QualificationName(""));
        Assert.Throws<ArgumentException>(() => new QualificationName("   "));
    }

    /// <summary>
    /// Check if ContainsDigits method behaves as expected.
    /// </summary>
    [Fact]
    public void ContainsDigits_BehavesAsExpected()
    {
        var name = new QualificationName("Biology");
        Assert.False(name.ContainsDigits("Biology"));
        Assert.True(name.ContainsDigits("Biology2"));
        Assert.False(name.ContainsDigits(""));
    }

    /// <summary>
    /// Check if IsValid method returns true for valid input.
    /// </summary>
    [Fact]
    public void IsValid_ReturnsTrue_ForValidValue()
    {
        var name = new QualificationName("History");
        Assert.True(name.IsValid("History"));
    }

    /// <summary>
    /// Check if IsValid method throws an ArgumentException for invalid input.
    /// </summary>
    [Fact]
    public void IsValid_Throws_ForInvalidValue()
    {
        var name = new QualificationName("Valid");
        Assert.Throws<ArgumentException>(() => name.IsValid(""));
        Assert.Throws<ArgumentException>(() => name.IsValid("123Name"));
    }

    /// <summary>
    /// Check if Update method correctly changes the value when given valid input.
    /// </summary>
    [Fact]
    public void Update_WithValidValue_ChangesValue()
    {
        var name = new QualificationName("Old");
        name.Update("New Name");
        Assert.Equal("New Name", name.ToString());
        Assert.Equal("New Name", name.Value);
    }

    /// <summary>
    /// Check if Update method throws an ArgumentException when given invalid input.
    /// </summary>
    [Fact]
    public void Update_WithInvalidValue_Throws()
    {
        var name = new QualificationName("Existing");
        Assert.Throws<ArgumentException>(() => name.Update("Name1"));
    }
}