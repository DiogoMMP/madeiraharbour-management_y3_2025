namespace Domain.Tests.Model.Qualification.Entities;

using Xunit;
using QualificationEntity = Domain.Model.Qualification.Entities.Qualification;

public class QualificationTest
{
    
    /// <summary>
    /// Check if the constructor initializes properties correctly.
    /// </summary>
    [Fact]
    public void Constructor_ShouldInitializeProperties()
    {
        var qualificationId = "123";
        var name = "Test Qualification";
        var qualification = new QualificationEntity(qualificationId, name);
        Assert.Equal(qualificationId, qualification.QualificationId.ToString());
        Assert.Equal(name, qualification.QualificationName.ToString());
    }

    /// <summary>
    /// Check if UpdateQualificationName correctly updates the name of the qualification.
    /// </summary>
    [Fact]
    public void UpdateQualificationName_ShouldUpdateName()
    {
        var qualification = new QualificationEntity("123", "Old Name");
        var newName = "New Name";
        qualification.UpdateQualificationName(newName);
        Assert.Equal(newName, qualification.QualificationName.ToString());
    }

    /// <summary>
    /// Check if UpdateQualificationId correctly updates the ID of the qualification.
    /// </summary>
    [Fact]
    public void UpdateQualificationId_ShouldUpdateId()
    {
        var qualification = new QualificationEntity("123", "Name");
        var newId = "456";
        qualification.UpdateQualificationId(newId);
        Assert.Equal(newId, qualification.QualificationId.ToString());
    }

    /// <summary>
    /// Check if GetQualificationId returns the correct string representation of the QualificationId.
    /// </summary>
    [Fact]
    public void GetQualificationId_ShouldReturnStringId()
    {
        var qualificationId = "123";
        var qualification = new QualificationEntity(qualificationId, "Name");
        var result = qualification.GetQualificationId();
        Assert.Equal(qualificationId, result);
    }

    /// <summary>
    /// Check if GetQualificationName returns the correct string representation of the QualificationName.
    /// </summary>
    [Fact]
    public void GetQualificationName_ShouldReturnStringName()
    {
        var name = "Qualification Name";
        var qualification = new QualificationEntity("123", name);
        var result = qualification.GetQualificationName();
        Assert.Matches(name, result);
    }
}