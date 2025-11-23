namespace Domain.Tests.Model.VesselVisitNotification.Entities;

using System;
using System.Collections.Generic;
using Domain.Model.CargoManifest.Entities;
using Domain.Model.CargoManifest.ValueObjects;
using Domain.Model.Dock.Entities;
using Domain.Model.Dock.ValueObjects;
using Domain.Model.PortAuthorityOfficer.Entities;
using Domain.Model.PortAuthorityOfficer.ValueObjects;
using Domain.Model.ShippingAgent.Entities;
using Domain.Model.ShippingAgent.ValueObjects;
using Domain.Model.ShippingAgentRepresentative.Entities;
using Domain.Model.ShippingAgentRepresentative.ValueObjects;
using Domain.Model.Vessel.Entities;
using Domain.Model.VesselVisitNotification.Entities;
using Domain.Model.VesselVisitNotification.ValueObjects;
using Domain.Model.VesselType.Entities;
using Domain.Model.VesselType.ValueObjects;
using Domain.Model.Shared;
using Xunit;

/// <summary>
/// Unit tests for the VesselVisitNotification entity.
/// </summary>
public class VesselVisitNotificationTest
{
    /// <summary>
    /// Helper method to build common dependencies for tests.
    /// </summary>
    // Helper to build common dependencies
    private static (Vessel vessel, ShippingAgent shippingAgent, VesselType vesselType, Dock dock) BuildVesselWithDock()
    {
        var vesselType = new VesselType(new VesselTypeName("Type A"), new Description("desc"), new Capacity(10), new Rows(1), new Bays(1), new Tiers(1));
        var dock = new Dock(DockId.Create("D00001"), DockName.Create("Dock1"), Location.Create("Loc"), Length.Create(100), Depth.Create(10), MaxDraft.Create(10), new List<VesselType> { vesselType });
        var shippingAgent = new ShippingAgent(new ShippingAgentId("SA1"), new Name("Agent"));
        var vessel = new Vessel("1234567", "Vessel Name", 100, vesselType, dock, shippingAgent);
        return (vessel, shippingAgent, vesselType, dock);
    }

    /// <summary>
    /// Tests that the first constructor creates a VVN with default status and fields.
    /// </summary>
    [Fact]
    public void FirstConstructor_CreatesVvnAndDefaults()
    {
        // Arrange
        var crewVvnId = VesselVisitNotificationId.Create(2025, "APRAM", 1);
        var crewMembers = new List<CrewMember> { new CrewMember(CitizenId.Parse("12345678"), Nationality.Parse("PT", "Portugal"), new Name("Crew A")) };
        var crewManifest = new CrewManifest(crewMembers, crewVvnId);
        var arrival = new Date(1, 12, DateTime.Today.Year);
        var departure = new Date(2, 12, DateTime.Today.Year);

        var (vessel, shippingAgent, vesselType, dock) = BuildVesselWithDock();
        var shippingRep = new ShippingAgentRepresentative(new ShippingAgentRepresentativeId("9a0b1c2d-3e4f-5678-9abc-def012345678"), new Name("Rep A"), shippingAgent);
        var pao = new PortAuthorityOfficer(new PortAuthorityOfficerId("3217dec2-c766-4100-be20-f4d999e60b70"), new Name("Officer A"));
        var cargo = new CargoManifest(Loading.Absent(), Unloading.Absent(), new List<Domain.Model.Container.Entities.Container>(), crewVvnId);

        // Act
        var vvn = new VesselVisitNotification(crewManifest, arrival, departure, cargo, pao, vessel, shippingRep, 5);

        // Assert - default status and fields
        Assert.Equal(VVNStatus.InProgress, vvn.GetVVNStatus());
        Assert.Equal(crewManifest, vvn.GetCrewManifest());
        Assert.Equal(arrival, vvn.GetDateArrival());
        Assert.Equal(departure, vvn.GetDateDeparture());
        Assert.Equal(cargo, vvn.GetCargoManifests());
        Assert.Equal(pao, vvn.GetPortAuthorityOfficer());
        Assert.Equal(vessel, vvn.GetVessel());
    }

    /// <summary>
    /// Tests that the second constructor creates a VVN with an existing ID and supports various update methods.
    /// </summary>
    [Fact]
    public void ExistingIdConstructor_Approve_AddDecision_UpdateMethods_Work()
    {
        // Arrange
        var vvnId = VesselVisitNotificationId.Parse("2025-APRAM-000010");
        var crew = new List<CrewMember> { new CrewMember(CitizenId.Parse("12345678"), Nationality.Parse("PT", "Portugal"), new Name("Crew A")) };
        var arrival = new Date(1, 12, DateTime.Today.Year);
        var departure = new Date(2, 12, DateTime.Today.Year);

        var (vessel, shippingAgent, vesselType, dock) = BuildVesselWithDock();
        var shippingRep = new ShippingAgentRepresentative(new ShippingAgentRepresentativeId("9a0b1c2d-3e4f-5678-9abc-def012345679"), new Name("Rep A"), shippingAgent);
        var pao = new PortAuthorityOfficer(new PortAuthorityOfficerId("e0f1b6b2-8a27-4d78-9b0b-2f4a6d0c1a2b"), new Name("Officer B"));
        var cargo = new CargoManifest(Loading.Absent(), Unloading.Absent(), new List<Domain.Model.Container.Entities.Container>(), vvnId);

        var decisions = new List<Decision>();
        var vvn = new VesselVisitNotification(vvnId, crew, arrival, departure, cargo, pao, vessel, shippingRep, decisions, VVNStatus.InProgress, new Reason("Initial submission"), null);

        // Act - Approve
        vvn.Approve();

        // Assert approve behaviour
        Assert.Equal(VVNStatus.Approved, vvn.GetVVNStatus());
        Assert.Null(vvn.GetReason());
        Assert.NotEmpty(vvn.GetDecisions());

        // Act - Update decisions
        var newDec = new Decision(pao.GetPortAuthorityOfficerId(), DateTimeOffset.UtcNow, VVNStatus.Approved, null);
        vvn.UpdateDecisions(new List<Decision> { newDec });
        Assert.Single(vvn.GetDecisions());
        Assert.Equal(newDec.ToString(), vvn.GetDecisions()[0].ToString());

        // Act - Updatestatus
        vvn.UpdateStatus(VVNStatus.Rejected);
        Assert.Equal(VVNStatus.Rejected, vvn.GetVVNStatus());

        // Act - UpdateReason
        var reason = new Reason("Test reason");
        vvn.UpdateReason(reason);
        Assert.Equal(reason, vvn.GetReason());

        // Act - UpdateCrewManifest
        var newCrew = new List<CrewMember> { new CrewMember(CitizenId.Parse("87654321"), Nationality.Parse("PT", "Portugal"), new Name("Crew B")) };
        var newCrewManifest = new CrewManifest(newCrew, vvnId);
        vvn.UpdateCrewManifest(newCrewManifest);
        Assert.Equal(newCrewManifest, vvn.GetCrewManifest());

        // Act - UpdateCargoManifests
        var newCargo = new CargoManifest(Loading.Present(), Unloading.Absent(), new List<Domain.Model.Container.Entities.Container>(), vvnId);
        vvn.UpdateCargoManifests(newCargo);
        Assert.Equal(newCargo, vvn.GetCargoManifests());

        // Act - AssignDock
        var otherDock = new Dock(DockId.Create("D00002"), DockName.Create("Dock2"), Location.Create("Loc2"), Length.Create(150), Depth.Create(12), MaxDraft.Create(11), new List<VesselType> { vesselType });
        vvn.AssignDock(otherDock);
        Assert.Equal(otherDock, vvn.GetDock());

        // Act - AddDecision directly
        var countBefore = vvn.GetDecisions().Count;
        vvn.AddDecision();
        Assert.Equal(countBefore + 1, vvn.GetDecisions().Count);
    }

    /// <summary>
    /// Tests that updating arrival and departure dates validates the dates correctly.
    /// </summary>
    [Fact]
    public void UpdateDateOfArrivalAndDeparture_ValidateDates()
    {
        // Arrange
        var vvnId = VesselVisitNotificationId.Parse("2025-APRAM-000020");
        var crew = new List<CrewMember>();
        var arrival = new Date(10, 12, DateTime.Today.Year);
        var departure = new Date(11, 12, DateTime.Today.Year);

        var (vessel, shippingAgent, vesselType, dock) = BuildVesselWithDock();
        var shippingRep = new ShippingAgentRepresentative(new ShippingAgentRepresentativeId("9a0b1c2d-3e4f-5678-9abc-def012345680"), new Name("Rep C"), shippingAgent);
        var pao = new PortAuthorityOfficer(new PortAuthorityOfficerId("9f93f3b5-2d3a-4c4e-8af8-0c9a7b2f1e3d"), new Name("Officer C"));
        var cargo = new CargoManifest(Loading.Absent(), Unloading.Absent(), new List<Domain.Model.Container.Entities.Container>(), vvnId);

        var vvn = new VesselVisitNotification(vvnId, crew, arrival, departure, cargo, pao, vessel, shippingRep, new List<Decision>(), VVNStatus.InProgress, null, null);

        // Valid updates
        vvn.UpdateDateOfArrival(new Date(12, 10, DateTime.Today.Year));
        vvn.UpdateDateOfDeparture(new Date(15, 12, DateTime.Today.Year));
        Assert.Equal(12, vvn.GetDateArrival().Day);
        Assert.Equal(15, vvn.GetDateDeparture().Day);

        // Invalid update: set departure before arrival
        Assert.Throws<ArgumentException>(() => { vvn.UpdateDateOfDeparture(new Date(1, 1, 2000)); });
    }

    /// <summary>
    /// Tests that the constructor with existing ID and approve/reject workflow works as expected.
    /// </summary>
    [Fact]
    public void Constructor_WithExistingId_And_ApproveReject_Workflow()
    {
        // Arrange: build minimal domain objects needed
        var vvnId = VesselVisitNotificationId.Parse("2025-APRAM-000010");
        var crew = new List<CrewMember> { new CrewMember(CitizenId.Parse("12345678"), Nationality.Parse("PT", "Portugal"), new Name("Crew A")) };
        var arrival = new Date(1, 12, DateTime.Today.Year);
        var departure = new Date(2, 12, DateTime.Today.Year);

        var vesselType = new VesselType(new VesselTypeName("Type A"), new Description("desc"), new Capacity(10), new Rows(1), new Bays(1), new Tiers(1));
        var dock = new Dock(DockId.Create("D00001"), DockName.Create("Dock1"), Location.Create("Loc"), Length.Create(100), Depth.Create(10), MaxDraft.Create(10), new List<VesselType> { vesselType });
        var shippingAgent = new ShippingAgent(new ShippingAgentId("SA1"), new Name("Agent"));
        var vessel = new Vessel("1234567", "Vessel Name", 100, vesselType, dock, shippingAgent);

        var shippingRep = new ShippingAgentRepresentative(new ShippingAgentRepresentativeId("9a0b1c2d-3e4f-5678-9abc-def012345681"), new Name("Rep"), shippingAgent);
        var pao = new PortAuthorityOfficer(new PortAuthorityOfficerId("4a1d7d1e-3e2b-4b6a-b2a8-2b1c6e4d7f9a"), new Name("Officer D"));

        var cargo = new CargoManifest(Loading.Absent(), Unloading.Absent(), new List<Domain.Model.Container.Entities.Container>(), vvnId);

        var decisions = new List<Decision>();

        var vvn = new VesselVisitNotification(vvnId, crew, arrival, departure, cargo, pao, vessel, shippingRep, decisions, VVNStatus.InProgress, new Reason("Init"), null);

        // Act: approve
        vvn.Approve();

        // Assert approve
        Assert.Equal(VVNStatus.Approved, vvn.GetVVNStatus());
        Assert.Null(vvn.GetReason());
        Assert.NotEmpty(vvn.GetDecisions());

        // Act: update status to rejected and ensure reason requirement
        vvn.UpdateStatus(VVNStatus.Rejected);
        Assert.Equal(VVNStatus.Rejected, vvn.GetVVNStatus());

        // When constructing a rejected VVN through constructor the reason is required - test that path separately
        Assert.Throws<ArgumentException>(() => { _ = new VesselVisitNotification(vvnId, crew, arrival, departure, cargo, pao, vessel, shippingRep, decisions, VVNStatus.Rejected, null, null); });
    }

    /// <summary>
    /// Tests that the constructor throws an exception when departure date is before arrival date.
    /// </summary>
    [Fact]
    public void VerifyIfDatesAreValid_Throws_WhenDepartureBeforeArrival()
    {
        var vvnId = VesselVisitNotificationId.Parse("2025-APRAM-000011");
        var crew = new CrewManifest(new List<CrewMember>(), vvnId);
        var arrival = new Date(5, 12, DateTime.Today.Year);
        var departure = new Date(1, 12, DateTime.Today.Year);

        var vesselType = new VesselType(new VesselTypeName("Type A"), new Description("desc"), new Capacity(10), new Rows(1), new Bays(1), new Tiers(1));
        var dock = new Dock(DockId.Create("D00002"), DockName.Create("Dock2"), Location.Create("Loc"), Length.Create(100), Depth.Create(10), MaxDraft.Create(10), new List<VesselType> { vesselType });
        var shippingAgent = new ShippingAgent(new ShippingAgentId("SA2"), new Name("Agent"));
        var vessel = new Vessel("1234567", "Vessel Name", 200, vesselType, dock, shippingAgent);
        var shippingRep = new ShippingAgentRepresentative(new ShippingAgentRepresentativeId("9a0b1c2d-3e4f-5678-9abc-def012345682"), new Name("Rep"), shippingAgent);
        var pao = new PortAuthorityOfficer(new PortAuthorityOfficerId("c2b1a9d8-7e6f-4c3b-b2a1-9d8c7e6f5a4b"), new Name("Officer E"));
        var cargo = new CargoManifest(Loading.Absent(), Unloading.Absent(), new List<Domain.Model.Container.Entities.Container>(), vvnId);

        Assert.Throws<ArgumentException>(() => { _ = new VesselVisitNotification(crew, arrival, departure, cargo, pao, vessel, shippingRep, 0); });
    }

    /// <summary>
    /// Tests that the getters for status and shipping agent representative return expected values.
    /// </summary>
    [Fact]
    public void Getters_StatusAndRepresentative_ReturnExpected()
    {
        // Arrange
        var vvnId = VesselVisitNotificationId.Parse("2025-APRAM-000030");
        var crew = new List<CrewMember>();
        var arrival = new Date(10, 12, DateTime.Today.Year);
        var departure = new Date(11, 12, DateTime.Today.Year);

        var (vessel, shippingAgent, vesselType, dock) = BuildVesselWithDock();
        var shippingRep = new ShippingAgentRepresentative(new ShippingAgentRepresentativeId("9a0b1c2d-3e4f-5678-9abc-def012345683"), new Name("Rep D"), shippingAgent);
        var pao = new PortAuthorityOfficer(new PortAuthorityOfficerId("f1e2d3c4-b5a6-4789-9abc-def012345678"), new Name("Officer F"));
        var cargo = new CargoManifest(Loading.Absent(), Unloading.Absent(), new List<Domain.Model.Container.Entities.Container>(), vvnId);

        var vvn = new VesselVisitNotification(vvnId, crew, arrival, departure, cargo, pao, vessel, shippingRep, new List<Decision>(), VVNStatus.InProgress, null, null);

        // Assert initial status getters
        Assert.Equal(VVNStatus.InProgress, vvn.GetVVNStatus());
        Assert.Equal(VVNStatus.InProgress, vvn.GetStatus());

        // Change status and assert both getters reflect it
        vvn.UpdateStatus(VVNStatus.Approved);
        Assert.Equal(VVNStatus.Approved, vvn.GetVVNStatus());
        Assert.Equal(VVNStatus.Approved, vvn.GetStatus());

        // Representative getter
        var rep = vvn.GetShippingAgentRepresentative();
        Assert.NotNull(rep);
        Assert.Equal(shippingRep.GetShippingAgentRepresentativeId().Value, rep.GetShippingAgentRepresentativeId().Value);
    }
}