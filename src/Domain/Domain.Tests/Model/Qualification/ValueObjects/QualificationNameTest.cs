using System;
using System.Linq;
using Xunit;
using Domain.Model.Qualification.ValueObjects;

namespace Domain.Tests.Model.Qualification.ValueObjects;

public class QualificationNameTest
{
    /// <summary>
    /// Check if the constructor initializes properties correctly with valid input.
    /// </summary>
    [Fact]
    public void Constructor_WithTwoWords_SetsValue()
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
        Assert.Throws<ArgumentException>(() => new QualificationName("Math 101"));
        Assert.Throws<ArgumentException>(() => new QualificationName("Science2 Major"));
    }

    /// <summary>
    /// Check if the constructor throws an ArgumentException when the input is a single word.
    /// </summary>
    [Fact]
    public void Constructor_WithSingleWord_ThrowsArgumentException()
    {
        Assert.Throws<ArgumentException>(() => new QualificationName("History"));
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
    /// Check if the constructor throws an ArgumentException when the input is longer than 150 characters.
    /// </summary>
    [Fact]
    public void Constructor_WithTooLongValue_ThrowsArgumentException()
    {
        string longName = string.Join(" ", Enumerable.Repeat("word", 38)) + " extra"; // >150 chars
        Assert.Throws<ArgumentException>(() => new QualificationName(longName));
    }

    /// <summary>
    /// Check if ContainsDigits method behaves as expected.
    /// </summary>
    [Fact]
    public void ContainsDigits_BehavesAsExpected()
    {
        var name = new QualificationName("Truck Driver");
        Assert.False(name.ContainsDigits("Truck Driver"));
        Assert.True(name.ContainsDigits("Truck2 Driver"));
        Assert.False(name.ContainsDigits(""));
    }

    /// <summary>
    /// Check if HasAtLeastTwoWords method behaves as expected.
    /// </summary>
    [Fact]
    public void HasAtLeastTwoWords_BehavesAsExpected()
    {
        var name = new QualificationName("Test Name");
        Assert.True(name.HasAtLeastTwoWords("Test Name"));
        Assert.False(name.HasAtLeastTwoWords("SingleWord"));
        Assert.False(name.HasAtLeastTwoWords(""));
    }

    /// <summary>
    /// Check if IsValid method returns true for valid input.
    /// </summary>
    [Fact]
    public void IsValid_ReturnsTrue_ForValidValue()
    {
        var name = new QualificationName("Crane Operator");
        Assert.True(name.IsValid("Crane Operator"));
    }

    /// <summary>
    /// Check if IsValid method throws an ArgumentException for invalid input.
    /// </summary>
    [Fact]
    public void IsValid_Throws_ForInvalidValue()
    {
        var name = new QualificationName("Valid Name");
        Assert.Throws<ArgumentException>(() => name.IsValid(""));
        Assert.Throws<ArgumentException>(() => name.IsValid("123 Name"));
        Assert.Throws<ArgumentException>(() => name.IsValid("SingleWord"));
    }

    /// <summary>
    /// Check if Update method correctly changes the value when given valid input.
    /// </summary>
    [Fact]
    public void Update_WithValidValue_ChangesValue()
    {
        var name = new QualificationName("Old Name");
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
        var name = new QualificationName("Existing Name");
        Assert.Throws<ArgumentException>(() => name.Update("Name1"));
        Assert.Throws<ArgumentException>(() => name.Update("SingleWord"));
    }
}