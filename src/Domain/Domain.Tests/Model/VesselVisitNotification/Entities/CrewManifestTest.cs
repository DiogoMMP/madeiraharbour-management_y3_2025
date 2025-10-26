namespace Domain.Tests.Model.VesselVisitNotification.Entities;

using System.Collections.Generic;
using Domain.Model.Shared;
using Domain.Model.VesselVisitNotification.Entities;
using Domain.Model.VesselVisitNotification.ValueObjects;
using Xunit;

/// <summary>
/// Unit tests for the CrewManifest entity.
/// </summary>
public class CrewManifestTest
{
    /// <summary>
    /// Tests that the constructor throws an ArgumentNullException when provided with null arguments.
    /// </summary>
    [Fact]
    public void Constructor_NullArguments_Throws()
    {
        Assert.Throws<System.ArgumentNullException>(() => new CrewManifest(null!, VesselVisitNotificationId.Parse("2025-APRAM-000001")));
        Assert.Throws<System.ArgumentNullException>(() => new CrewManifest(new List<CrewMember>(), null!));
    }

    /// <summary>
    /// Tests adding and removing crew members updates the total crew count correctly.
    /// </summary>
    [Fact]
    public void AddAndRemoveCrewMembers_UpdateTotalCrew()
    {
        var vvnId = VesselVisitNotificationId.Parse("2025-APRAM-000001");
        var crew = new List<CrewMember>();
        var cm = new CrewMember(CitizenId.Parse("12345678"), Nationality.Parse("PT", "Portugal"), new Name("Crew One"));
        var manifest = new CrewManifest(crew, vvnId);

        Assert.Equal(0, manifest.GetTotalCrewMembers().Value);

        manifest.AddCrewMember(cm);
        Assert.Equal(1, manifest.GetTotalCrewMembers().Value);
        Assert.Contains(cm, manifest.GetAllCrewMembers());

        manifest.RemoveCrewMember(cm);
        Assert.Equal(0, manifest.GetTotalCrewMembers().Value);
    }
}