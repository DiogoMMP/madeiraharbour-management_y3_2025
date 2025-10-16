using System;
using Xunit;
using Domain.Model.Qualification.ValueObjects;

namespace Domain.Tests.Model.Qualification.ValueObjects;

public class QualificationIdTest
{
    /// <summary>
    /// Check if the constructor initializes properties correctly with valid alphanumeric input.
    /// </summary>
    [Fact]
    public void Constructor_WithAlphanumeric_SetsValue()
    {
        var id = new QualificationId("abc123");
        Assert.Equal("abc123", id.ToString());
    }

    /// <summary>
    /// Check if the constructor throws an ArgumentException when the input contains invalid characters.
    /// </summary>
    [Fact]
    public void Constructor_WithInvalidCharacters_ThrowsArgumentException()
    {
        Assert.Throws<ArgumentException>(() => new QualificationId("abc-123"));
        Assert.Throws<ArgumentException>(() => new QualificationId("abc 123"));
        Assert.Throws<ArgumentException>(() => new QualificationId("abc@123"));
    }

    /// <summary>
    /// Check if the constructor throws an ArgumentException when the input is empty or whitespace.
    /// </summary>
    [Fact]
    public void Constructor_WithEmptyOrWhitespace_ThrowsArgumentException()
    {
        Assert.Throws<ArgumentException>(() => new QualificationId(""));
        Assert.Throws<ArgumentException>(() => new QualificationId("   "));
    }

    /// <summary>
    /// Check if the constructor throws an ArgumentException when the input is longer than 15 characters.
    /// </summary>
    [Fact]
    public void Constructor_WithTooLongValue_ThrowsArgumentException()
    {
        Assert.Throws<ArgumentException>(() => new QualificationId("abcdefghijklmnop")); // 16 chars
    }

    /// <summary>
    /// Check if IsAlphanumeric method behaves as expected.
    /// </summary>
    [Fact]
    public void IsAlphanumeric_BehavesAsExpected()
    {
        var id = new QualificationId("abc123");
        Assert.True(id.IsAlphanumeric("abc123"));
        Assert.True(id.IsAlphanumeric("ABC"));
        Assert.True(id.IsAlphanumeric("123"));
        Assert.False(id.IsAlphanumeric("abc-123"));
        Assert.False(id.IsAlphanumeric(""));
    }

    /// <summary>
    /// Check if IsValid method behaves as expected.
    /// </summary>
    [Fact]
    public void IsValid_ReturnsTrue_ForValidValue()
    {
        var id = new QualificationId("abc123");
        Assert.True(id.IsValid("abc123"));
        Assert.True(id.IsValid("A1B2C3"));
    }

    /// <summary>
    /// Check if IsValid method throws an ArgumentException for invalid input.
    /// </summary>
    [Fact]
    public void IsValid_Throws_ForInvalidValue()
    {
        var id = new QualificationId("abc123");
        Assert.Throws<ArgumentException>(() => id.IsValid(""));
        Assert.Throws<ArgumentException>(() => id.IsValid("abc-123"));
        Assert.Throws<ArgumentException>(() => id.IsValid("abcdefghijklmnop")); // 16 chars
    }

    /// <summary>
    /// Check if Update method correctly updates the value when given a valid new value.
    /// </summary>
    [Fact]
    public void Update_WithValidValue_ChangesValue()
    {
        var id = new QualificationId("abc123");
        id.Update("xyz789");
        Assert.Equal("xyz789", id.ToString());
    }

    /// <summary>
    /// Check if Update method throws an ArgumentException when given an invalid new value.
    /// </summary>
    [Fact]
    public void Update_WithInvalidValue_Throws()
    {
        var id = new QualificationId("abc123");
        Assert.Throws<ArgumentException>(() => id.Update("invalid id!"));
        Assert.Throws<ArgumentException>(() => id.Update("abcdefghijklmnop")); // 16 chars
    }
}