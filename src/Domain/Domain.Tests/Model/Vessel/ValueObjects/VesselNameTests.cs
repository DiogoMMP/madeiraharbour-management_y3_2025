using System;
using Domain.Model.Vessel.ValueObjects;
using Xunit;

namespace Domain.Tests.Model.Vessel.ValueObjects;

public class VesselNameTests {
    /// <summary>
    /// Test the constructor with valid value.
    /// </summary>
    [Fact]
    public void Constructor_WithValidValue_SetsValue()
    {
        // Arrange
        var value = "Bulk Carrier";

        // Act
        var name = new VesselName(value);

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
        Assert.Throws<ArgumentException>(() => new VesselName(null!));
        Assert.Throws<ArgumentException>(() => new VesselName("   "));
    }

    /// <summary>
    /// Test the constructor with invalid format.
    /// </summary>
    [Fact]
    public void Constructor_WithInvalidFormat_ThrowsArgumentException()
    {
        // Names containing digits are considered invalid per new rules
        Assert.Throws<ArgumentException>(() => new VesselName("Vessel"));
        Assert.Throws<ArgumentException>(() => new VesselName("12345"));
        Assert.Throws<ArgumentException>(() => new VesselName("Name9Name"));
    }

    /// <summary>
    /// Test the Update method with valid and invalid values.
    /// </summary>
    [Fact]
    public void Update_WithValidValue_ChangesValue()
    {
        var name = new VesselName("General Cargo");

        name.Update("Bulk Carrier");

        Assert.Equal("Bulk Carrier", name.Value);
    }

    /// <summary>
    /// Test the Update method with invalid value.
    /// </summary>
    [Fact]
    public void Update_WithInvalidValue_ThrowsAndDoesNotChange()
    {
        var name = new VesselName("General Cargo");

        Assert.Throws<ArgumentException>(() => name.Update("Invalid1"));
        Assert.Equal("General Cargo", name.Value);
    }

    /// <summary>
    /// Test the ContainsDigits method.
    /// </summary>
    [Fact]
    public void ContainsDigits_ReturnsExpected()
    {
        var name = new VesselName("General Cargo");

        Assert.True(name.ContainsDigits("abc1"));
        Assert.False(name.ContainsDigits("abcdef"));
    }

    /// <summary>
    /// Test the HasAtLeastTwoWords method.
    /// </summary>
    [Fact]
    public void HasAtLeastTwoWords_ReturnsExpected()
    {
        var name = new VesselName("General Cargo");

        Assert.True(name.HasAtLeastTwoWords("hello world"));
        Assert.False(name.HasAtLeastTwoWords("singleword"));
    }
}