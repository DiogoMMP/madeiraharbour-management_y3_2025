using System;

namespace Domain.Tests.Model.VesselType.Entities;

using Domain.Model.VesselType.Entities;
using Domain.Model.VesselType.ValueObjects;
using Domain.Model.Shared;
using Xunit;

/// <summary>
/// Unit tests for the VesselType entity
/// </summary>
public class VesselTypeTest
{
    /// <summary>
    /// Test the constructor with valid arguments.
    /// </summary>
    [Fact]
    public void Constructor_WithValidArguments_CreatesVesselType()
    {
        // Arrange
        var name = new VesselTypeName("VT12345");
        var description = new Description("Standard vessel type for testing");
        var rows = new Rows(2);
        var bays = new Bays(3);
        var tiers = new Tiers(4);
        var capacity = new Capacity(rows.Value * bays.Value * tiers.Value); // 24

        // Act
        var vesselType = new VesselType(name, description, capacity, rows, bays, tiers);

        // Assert
        Assert.Equal(name.Value, vesselType.GetVesselTypeName().Value);
        Assert.Equal(description.Value, vesselType.GetDescription().Value);
        Assert.Equal(capacity.Value, vesselType.GetCapacity().Value);
        Assert.Equal(rows.Value, vesselType.GetMaxRows().Value);
        Assert.Equal(bays.Value, vesselType.GetMaxBays().Value);
        Assert.Equal(tiers.Value, vesselType.GetMaxTiers().Value);
    }

    /// <summary>
    /// Test the constructor with mismatched capacity.
    /// </summary>
    [Fact]
    public void Constructor_WithMismatchedCapacity_ThrowsArgumentException()
    {
        // Arrange
        var name = new VesselTypeName("VT54321");
        var description = new Description("Invalid capacity vessel type");
        var rows = new Rows(2);
        var bays = new Bays(2);
        var tiers = new Tiers(2);
        var wrongCapacity = new Capacity(100); // does not equal 2*2*2 = 8

        // Act & Assert
        Assert.Throws<ArgumentException>(() => new VesselType(name, description, wrongCapacity, rows, bays, tiers));
    }
}