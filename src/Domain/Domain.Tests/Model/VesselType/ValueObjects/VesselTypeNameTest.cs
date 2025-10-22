using System;

namespace Domain.Tests.Model.VesselType.ValueObjects;

using Domain.Model.VesselType.ValueObjects;
using Xunit;

/// <summary>
/// Unit tests for the VesselTypeName value object
/// </summary>
public class VesselTypeNameTest
{
    /// <summary>
    /// Test the constructor with valid value.
    /// </summary>
    [Fact]
    public void Constructor_WithValidValue_SetsValue()
    {
        // Arrange
        var value = "VT12345";

        // Act
        var name = new VesselTypeName(value);

        // Assert
        Assert.Equal(value, name.Value);
        Assert.Equal(value, name.ToString());
    }

    /// <summary>
    /// Test the constructor with null or whitespace value.
    /// </summary>
    [Fact]
    public void Constructor_WithNullOrWhitespace_ThrowsArgumentException()
    {
        Assert.Throws<ArgumentException>(() => new VesselTypeName(null!));
        Assert.Throws<ArgumentException>(() => new VesselTypeName("   "));
    }

    /// <summary>
    /// Test the constructor with invalid format.
    /// </summary>
    [Fact]
    public void Constructor_WithInvalidFormat_ThrowsArgumentException()
    {
        Assert.Throws<ArgumentException>(() => new VesselTypeName("VT1234")); // too short
        Assert.Throws<ArgumentException>(() => new VesselTypeName("ABC12345")); // wrong prefix
        Assert.Throws<ArgumentException>(() => new VesselTypeName("VT12A45")); // contains letter in digits
    }

    /// <summary>
    /// Test the Update method with valid and invalid values.
    /// </summary>
    [Fact]
    public void Update_WithValidValue_ChangesValue()
    {
        var name = new VesselTypeName("VT00001");

        name.Update("VT99999");

        Assert.Equal("VT99999", name.Value);
    }

    /// <summary>
    /// Test the Update method with invalid value.
    /// </summary>
    [Fact]
    public void Update_WithInvalidValue_ThrowsAndDoesNotChange()
    {
        var name = new VesselTypeName("VT00001");

        Assert.Throws<ArgumentException>(() => name.Update("invalid"));
        Assert.Equal("VT00001", name.Value);
    }

    /// <summary>
    /// Test the ContainsDigits method.
    /// </summary>
    [Fact]
    public void ContainsDigits_ReturnsExpected()
    {
        var name = new VesselTypeName("VT11111");

        Assert.True(name.ContainsDigits("abc1"));
        Assert.False(name.ContainsDigits("abcdef"));
    }

    /// <summary>
    /// Test the HasAtLeastTwoWords method.
    /// </summary>
    [Fact]
    public void HasAtLeastTwoWords_ReturnsExpected()
    {
        var name = new VesselTypeName("VT11111");

        Assert.True(name.HasAtLeastTwoWords("hello world"));
        Assert.False(name.HasAtLeastTwoWords("singleword"));
    }
}