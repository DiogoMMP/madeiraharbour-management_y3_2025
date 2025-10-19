namespace Domain.Tests.Model.Dock.Entities;

using System;
using System.Collections.Generic;
using Xunit;
using DockEntity = Domain.Model.Dock.Entities.Dock;
using Domain.Model.Dock.ValueObjects;
using Domain.Model.Shared;
using VesselTypeEntity = Domain.Model.VesselType.Entities.VesselType;

/// <summary>
/// Unit tests for the Dock entity
/// </summary>
public class DockTest
{
    /// <summary>
    /// Check if the constructor initializes properties correctly with valid values.
    /// </summary>
    [Fact]
    public void Constructor_ShouldInitializeProperties()
    {
        var dockId = DockId.Create("D00001");
        var dockName = DockName.Create("Main Dock");
        var location = Location.Create("Port A");
        var length = Length.Create(200.123m);
        var depth = Depth.Create(12.345m);
        var maxDraft = MaxDraft.Create(10.5m);
        var distances = new Dictionary<string, decimal> { { "StorageA", 100m } };
        var dockDistance = DockDistance.Create(distances);

        var vt = new VesselTypeEntity(new Name("Panamax"), new Description("Standard vessel type"), new Capacity(1000), new Rows(10), new Bays(5), new Tiers(3));
        var vesselTypes = new List<VesselTypeEntity> { vt };

        var dock = new DockEntity(dockId, dockName, location, length, depth, maxDraft, dockDistance, vesselTypes);

        Assert.Equal("D00001", dock.GetDockId().ToString());
        Assert.Equal("Main Dock", dock.GetDockName().ToString());
        Assert.Equal("Port A", dock.GetLocation().ToString());
        Assert.Equal(length.ToString(), dock.GetLength().ToString());
        Assert.Equal(depth.ToString(), dock.GetDepth().ToString());
        Assert.Equal(maxDraft.ToString(), dock.GetMaxDraft().ToString());
        Assert.Equal(dockDistance.ToString(), dock.GetDockDistance().ToString());
        Assert.Single(dock.GetVesselTypes());
        Assert.Equal("Panamax", dock.GetVesselTypes()[0].GetVesselTypeName().ToString());
    }

    /// <summary>
    /// Check if update methods correctly modify the properties.
    /// </summary>
    [Fact]
    public void UpdateMethods_ShouldModifyProperties()
    {
        var dock = CreateSampleDock();

        dock.UpdateDockName(DockName.Create("Secondary Dock"));
        Assert.Equal("Secondary Dock", dock.GetDockName().ToString());

        dock.UpdateLocation(Location.Create("Port B"));
        Assert.Equal("Port B", dock.GetLocation().ToString());

        dock.UpdateLength(Length.Create(300.5m));
        Assert.Equal(Length.Create(300.5m).ToString(), dock.GetLength().ToString());

        dock.UpdateDepth(Depth.Create(20m));
        Assert.Equal(Depth.Create(20m).ToString(), dock.GetDepth().ToString());

        dock.UpdateMaxDraft(MaxDraft.Create(15.75m));
        Assert.Equal(MaxDraft.Create(15.75m).ToString(), dock.GetMaxDraft().ToString());

        var newDistances = new Dictionary<string, decimal> { { "StorageB", 50.25m } };
        dock.UpdateDockDistance(DockDistance.Create(newDistances));
        Assert.Contains("StorageB", dock.GetDockDistance().ToString());
    }

    /// <summary>
    /// Check if UpdateVesselTypes correctly replaces the vessel types list.
    /// </summary>
    [Fact]
    public void UpdateVesselTypes_ShouldReplaceList()
    {
        var dock = CreateSampleDock();

        var vt2 = new VesselTypeEntity(new Name("NeoPanamax"), new Description("Another type"), new Capacity(2000), new Rows(12), new Bays(6), new Tiers(4));
        var newList = new List<VesselTypeEntity> { vt2 };

        dock.UpdateVesselTypes(newList);

        Assert.Single(dock.GetVesselTypes());
        Assert.Equal("NeoPanamax", dock.GetVesselTypes()[0].GetVesselTypeName().ToString());
    }

    /// <summary>
    /// UpdateVesselTypes should throw for null or empty list.
    /// </summary>
    [Fact]
    public void UpdateVesselTypes_ShouldThrow_ForNullOrEmpty()
    {
        var dock = CreateSampleDock();

        Assert.Throws<ArgumentException>(() => dock.UpdateVesselTypes(null!));
        Assert.Throws<ArgumentException>(() => dock.UpdateVesselTypes(new List<VesselTypeEntity>()));
    }

    /// <summary>
    /// CreateSampleDock creates a sample Dock entity for testing.
    /// </summary>
    private static DockEntity CreateSampleDock()
    {
        var dockId = DockId.Create("D00002");
        var dockName = DockName.Create("Sample Dock");
        var location = Location.Create("Port X");
        var length = Length.Create(150);
        var depth = Depth.Create(8.5m);
        var maxDraft = MaxDraft.Create(7);
        var distances = new Dictionary<string, decimal> { { "StorageA", 10m } };
        var dockDistance = DockDistance.Create(distances);

        var vt = new VesselTypeEntity(new Name("Panamax"), 
            new Description("Standard vessel type"), 
            new Capacity(1000), 
            new Rows(10), 
            new Bays(5), 
            new Tiers(3));
        var vesselTypes = new List<VesselTypeEntity> { vt };

        return new DockEntity(dockId, dockName, location, length, depth, maxDraft, dockDistance, vesselTypes);
    }
}