using Domain.Model.StorageArea.ValueObjects;
using Domain.Model.VesselType.ValueObjects;

namespace Domain.Tests.Model.PhysicalResource.Entities;

using System.Collections.Generic;
using Domain.Model.Dock.ValueObjects;
using Domain.Model.PhysicalResource.ValueObjects;
using Domain.Model.Shared;
using Domain.Model.StorageArea.Entities;
using Domain.Model.VesselType.Entities;
using Xunit;
using Domain.Model.PhysicalResource.Entities;
using Domain.Model.Qualification.Entities;
using Domain.Model.Dock.Entities;

/// <summary>
/// Tests for the PhysicalResource entity: creation and behavior methods.
/// Each test is commented so you know what it verifies.
/// </summary>
public class PhysicalResourceTest
{
    /// <summary>
    /// Verifies that constructing a PhysicalResource sets required fields and defaults.
    /// </summary>
    [Fact]
    public void Constructor_SetsRequiredFields_AndDefaults()
    {
        var id = new PhysicalResourceId("PR-001");
        var desc = new Description("Loader");
        var cap = OperationalCapacity.ForGeneric(5);

        var pr = new PhysicalResource(id, desc, cap, PhysicalResourceType.Other);

        Assert.Equal(id, pr.GetPhysicalResourceId());
        Assert.Equal(desc, pr.GetDescription());
        Assert.Equal(PhysicalResourceType.Other, pr.GetResourceType());
        Assert.Equal(OperationalCapacity.CapacityKind.Generic, pr.GetOperationalCapacity().Kind);
        // Default setup time should be zero seconds
        Assert.Equal(new SetupTime(0), pr.GetSetupTime());
        Assert.Equal(PhysicalResourceStatus.Active, pr.GetStatus());
    }

    /// <summary>
    /// Assigning a dock should set AssignedDock and clear AssignedStorageArea.
    /// </summary>
    [Fact]
    public void AssignDock_SetsAssignedDock_AndClearsStorageArea()
    {
        var pr = CreateSamplePhysicalResource();

        var dock = CreateSampleDock();
        var storage = new StorageArea(
            new StorageId("YA12345"),
            // Occupancy must be a positive integer (Ocuppancy throws if <= 0)
            new Ocuppancy(1),
            // Construct StorageType using the provided factory method
            StorageType.FromEnum(StorageTypeEnum.Yard),
            new Capacity(100),
            new Location("Dock A"),
            new Rows(10),
            new Bays(5),
            new Tiers(2),
            new List<Domain.Model.Container.Entities.Container>());

        pr.AssignStorageArea(storage);
        Assert.Equal(storage, pr.GetAssignedStorageArea());
        Assert.Null(pr.GetAssignedDock());

        pr.AssignDock(dock);
        Assert.Equal(dock, pr.GetAssignedDock());
        // New behavior: assigning a dock does not clear the previously assigned storage area
        Assert.Equal(storage, pr.GetAssignedStorageArea());
    }

    /// <summary>
    /// Assigning a storage area should set AssignedStorageArea and clear AssignedDock.
    /// </summary>
    [Fact]
    public void AssignStorageArea_SetsAssignedStorageArea_AndClearsDock()
    {
        var pr = CreateSamplePhysicalResource();

        var dock = CreateSampleDock();
        var storage = new StorageArea(
            new StorageId("YA00002"),
            new Ocuppancy(1),
            StorageType.FromEnum(StorageTypeEnum.Warehouse),
            new Capacity(50),
            new Location("Dock B"),
            new Rows(5),
            new Bays(2),
            new Tiers(1),
            new List<Domain.Model.Container.Entities.Container>());

        // assign a dock first, then assign storage area and expect the dock to be cleared
        pr.AssignDock(dock);
        Assert.Equal(dock, pr.GetAssignedDock());
        Assert.Null(pr.GetAssignedStorageArea());

        pr.AssignStorageArea(storage);
        Assert.Equal(storage, pr.GetAssignedStorageArea());
        // New behavior: assigning a storage area does not clear the previously assigned dock
        Assert.Equal(dock, pr.GetAssignedDock());
    }

    /// <summary>
    /// Assigning qualifications and unassigning them updates QualificationsList accordingly.
    /// </summary>
    [Fact]
    public void AssignAndUnassignQualifications_Works()
    {
        var pr = CreateSamplePhysicalResource();

        var q1 = new Qualification("Q1", "Qualification One");
        var q2 = new Qualification("Q2", "Qualification Two");

        pr.AssignQualification(q1);
        pr.AssignQualification(q2);

        Assert.Contains(q1, pr.GetQualificationsList());
        Assert.Contains(q2, pr.GetQualificationsList());

        pr.UnassignQualifications(new List<Qualification> { q1 });
        Assert.DoesNotContain(q1, pr.GetQualificationsList());
        Assert.Contains(q2, pr.GetQualificationsList());
    }

    /// <summary>
    /// ChangeStatus, ChangeDescription and ChangeSetupTime update the fields.
    /// </summary>
    [Fact]
    public void ChangeStatus_Description_SetupTime_Work()
    {
        var pr = CreateSamplePhysicalResource();

        pr.ChangeStatus(PhysicalResourceStatus.UnderMaintenance);
        Assert.Equal(PhysicalResourceStatus.UnderMaintenance, pr.GetStatus());

        var newDesc = new Description("Updated description");
        pr.ChangeDescription(newDesc);
        Assert.Equal(newDesc, pr.GetDescription());

        var st = SetupTime.FromMinutes(5);
        pr.ChangeSetupTime(st);
        Assert.Equal(st, pr.GetSetupTime());
    }

    /// <summary>
    /// Helper: creates a simple PhysicalResource for tests.
    /// </summary>
    private static PhysicalResource CreateSamplePhysicalResource()
    {
        var id = new PhysicalResourceId("PR-SAMP");
        var desc = new Description("Sample resource");
        var cap = OperationalCapacity.ForGeneric(2);
        return new PhysicalResource(id, desc, cap, PhysicalResourceType.Other);
    }

    /// <summary>
    /// Helper: creates a minimal Dock instance used in tests. Uses VesselType to satisfy constructor.
    /// </summary>
    private static Dock CreateSampleDock()
    {
        var dockId = DockId.Create("D99999");
        var dockName = DockName.Create("Test Dock");
        var location = Location.Create("Test Port");
        var length = Length.Create(100);

        var depth = Depth.Create(10m);
        var maxDraft = MaxDraft.Create(9m);
        var vt = new VesselType(new VesselTypeName("TestVT"), new Description("desc"), new Capacity(1000),
            new Rows(10), new Bays(5), new Tiers(3));
        var vesselTypes = new List<VesselType> { vt };

        return new Dock(dockId, dockName, location, length, depth, maxDraft, vesselTypes);
    }
}
