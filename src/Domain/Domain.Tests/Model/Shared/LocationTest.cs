namespace Domain.Tests.Model.Shared;

using Domain.Model.Shared;
using System;
using Xunit;

/// <summary>
/// Tests for the Location value object.
/// </summary>
public class LocationTest
{
    /// <summary>
    /// Tests that creating a Location with a valid value trims whitespace and sets the value correctly.
    /// </summary>
    [Fact]
    public void Create_WithValidValue_TrimsAndSets()
    {
        var l = Location.Create("  Porto ");
        Assert.Equal("Porto", l.Value);
        Assert.Equal("Porto", l.ToString());
    }

    /// <summary>
    /// Tests that creating a Location with null or empty value throws an ArgumentException.
    /// </summary>
    [Theory]
    [InlineData(null)]
    [InlineData("")]
    [InlineData("   ")]
    public void Create_WithNullOrEmpty_Throws(string input)
    {
        Assert.Throws<ArgumentException>(() => Location.Create(input));
    }

    /// <summary>
    /// Tests that creating a Location with invalid characters throws an ArgumentException.
    /// </summary>
    [Fact]
    public void Equality_And_ImplicitConversion_Work()
    {
        var a = Location.Create("X");
        var b = Location.Create("X");
        Assert.True(a.Equals(b));
        Assert.True(a == b);
        string s = a;
        Assert.Equal("X", s);
    }
    
    /// <summary>
    /// Tests that GetHashCode returns the same value for equal Location objects.
    /// </summary>
    [Fact]
    public void GetHashCode_SameForEqualObjects()
    {
        var a = Location.Create("Y");
        var b = Location.Create("Y");
        Assert.Equal(a.GetHashCode(), b.GetHashCode());
    }
    
}

