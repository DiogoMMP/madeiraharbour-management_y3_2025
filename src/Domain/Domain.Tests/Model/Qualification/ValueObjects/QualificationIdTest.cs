using System;
using Xunit;
using Domain.Model.Qualification.ValueObjects;

namespace Domain.Tests.Model.Qualification.ValueObjects;

public class QualificationIdTest
{
    [Fact]
    public void Constructor_WithDigits_SetsValue()
    {
        var id = new QualificationId("12345");
        Assert.Equal("12345", id.ToString());
    }

    [Fact]
    public void Constructor_WithNonDigits_ThrowsArgumentException()
    {
        Assert.Throws<ArgumentException>(() => new QualificationId("abc123"));
    }

    [Fact]
    public void Constructor_WithEmptyOrWhitespace_ThrowsArgumentException()
    {
        Assert.Throws<ArgumentException>(() => new QualificationId(""));
        Assert.Throws<ArgumentException>(() => new QualificationId("   "));
    }

    [Fact]
    public void ContainsDigits_BehavesAsExpected()
    {
        var id = new QualificationId("1");
        //Assert.True(id.ContainsDigits("123"));
        //Assert.False(id.ContainsDigits("12a3"));
        //Assert.False(id.ContainsDigits(""));
    }

    [Fact]
    public void IsValid_ReturnsTrue_ForValidValue()
    {
        var id = new QualificationId("9876");
        Assert.True(id.IsValid("9876"));
    }

    [Fact]
    public void IsValid_Throws_ForInvalidValue()
    {
        var id = new QualificationId("1");
        Assert.Throws<ArgumentException>(() => id.IsValid(""));
        Assert.Throws<ArgumentException>(() => id.IsValid("12x"));
    }

    [Fact]
    public void Update_WithValidValue_ChangesValue()
    {
        var id = new QualificationId("1");
        id.Update("2");
        Assert.Equal("2", id.ToString());
    }

    [Fact]
    public void Update_WithInvalidValue_Throws()
    {
        var id = new QualificationId("1");
        Assert.Throws<ArgumentException>(() => id.Update("invalid"));
    }
}