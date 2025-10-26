using System;

namespace Domain.Tests.Model.Qualification.Entities;

using Xunit;
using QualificationEntity = Domain.Model.Qualification.Entities.Qualification;

public class QualificationTest
{
    /// <summary>
    /// Check if the constructor initializes properties correctly with valid values.
    /// </summary>
    [Fact]
    public void Constructor_ShouldInitializeProperties()
    {
        var qualificationId = "A123";
        var name = "Test Qualification";
        var qualification = new QualificationEntity(qualificationId, name);
        Assert.NotNull(qualification.QualificationId);
        Assert.NotNull(qualification.QualificationName);
        Assert.Equal(qualificationId, qualification.QualificationId.ToString());
        Assert.Equal(name, qualification.QualificationName.ToString());
    }

    /// <summary>
    /// Constructor should throw if name is a single word.
    /// </summary>
    [Fact]
    public void Constructor_ShouldThrow_ForSingleWordName()
    {
        var qualificationId = "A123";
        var name = "Singleword";
        Assert.Throws<ArgumentException>(() => new QualificationEntity(qualificationId, name));
    }

    /// <summary>
    /// Constructor should throw if name contains digits.
    /// </summary>
    [Fact]
    public void Constructor_ShouldThrow_ForNameWithDigits()
    {
        var qualificationId = "A123";
        var name = "Test1 Qualification";
        Assert.Throws<ArgumentException>(() => new QualificationEntity(qualificationId, name));
    }

    /// <summary>
    /// Constructor should throw if id contains invalid characters.
    /// </summary>
    [Fact]
    public void Constructor_ShouldThrow_ForInvalidId()
    {
        var qualificationId = "A-123";
        var name = "Test Qualification";
        Assert.Throws<ArgumentException>(() => new QualificationEntity(qualificationId, name));
    }

    /// <summary>
    /// Check if UpdateQualificationName correctly updates the name of the qualification.
    /// </summary>
    [Fact]
    public void UpdateQualificationName_ShouldUpdateName()
    {
        var qualification = new QualificationEntity("A123", "Old Name");
        var newName = "New Name";
        qualification.UpdateQualificationName(newName);
        Assert.NotNull(qualification.QualificationName);
        Assert.Equal(newName, qualification.QualificationName.ToString());
    }

    /// <summary>
    /// UpdateQualificationName should throw if new name is invalid.
    /// </summary>
    [Fact]
    public void UpdateQualificationName_ShouldThrow_ForInvalidName()
    {
        var qualification = new QualificationEntity("A123", "Old Name");
        Assert.Throws<ArgumentException>(() => qualification.UpdateQualificationName("Singleword"));
        Assert.Throws<ArgumentException>(() => qualification.UpdateQualificationName("Name1 WithDigit"));
    }

    /// <summary>
    /// Check if UpdateQualificationId correctly updates the ID of the qualification.
    /// </summary>
    [Fact]
    public void UpdateQualificationId_ShouldUpdateId()
    {
        var qualification = new QualificationEntity("A123", "Valid Name");
        var newId = "B456";
        qualification.UpdateQualificationId(newId);
        Assert.NotNull(qualification.QualificationId);
        Assert.Equal(newId, qualification.QualificationId.ToString());
    }

    /// <summary>
    /// UpdateQualificationId should throw if new id is invalid.
    /// </summary>
    [Fact]
    public void UpdateQualificationId_ShouldThrow_ForInvalidId()
    {
        var qualification = new QualificationEntity("A123", "Valid Name");
        Assert.Throws<ArgumentException>(() => qualification.UpdateQualificationId("A-123"));
        Assert.Throws<ArgumentException>(() => qualification.UpdateQualificationId("abcdefghijklmnop")); // 16 chars
    }

    /// <summary>
    /// Check if GetQualificationId returns the correct string representation of the QualificationId.
    /// </summary>
    [Fact]
    public void GetQualificationId_ShouldReturnStringId()
    {
        var qualificationId = "A123";
        var qualification = new QualificationEntity(qualificationId, "Valid Name");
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
        var qualification = new QualificationEntity("A123", name);
        var result = qualification.GetQualificationName();
        Assert.Equal(name, result);
    }
}