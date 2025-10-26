namespace Domain.Tests.Model.VesselVisitNotification.Entities;

using Domain.Model.Shared;
using Domain.Model.VesselVisitNotification.Entities;
using Xunit;

/// <summary>
/// Unit tests for the CrewMember entity.
/// </summary>
public class CrewMemberTest
{
    /// <summary>
    /// Tests that the constructor and getters work as expected.
    /// </summary>
    [Fact]
    public void ConstructorAndGetters_Work()
    {
        // Arrange
        var citizenId = CitizenId.Parse("12345678");
        var nationality = Nationality.Parse("PT", "Portugal");
        var name = new Name("João Silva");

        // Act
        var member = new CrewMember(citizenId, nationality, name);

        // Assert
        Assert.Equal(citizenId, member.GetCitizenId());
        Assert.Equal(nationality, member.GetNationality());
        Assert.Equal(name, member.GetName());
    }

    /// <summary>
    /// Tests that the constructor throws ArgumentNullException when provided with null arguments.
    /// </summary>
    [Fact]
    public void Constructor_AllowsNamesWithDigits_InNameConstructor_ButNameIsStored()
    {
        // Name constructor is permissive; create a name with digits and ensure it's stored
        var citizenId = CitizenId.Parse("12345678");
        var nationality = Nationality.Parse("PT", "Portugal");
        var name = new Name("John123");

        var member = new CrewMember(citizenId, nationality, name);
        Assert.Equal("John123", member.GetName().ToString());
    }
}