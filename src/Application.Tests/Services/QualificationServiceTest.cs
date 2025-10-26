using System.Collections.Generic;
using System.Threading.Tasks;
using Application.Services;
using DataModel.DTO;
using DataModel.Mapper;
using Domain.Factories;
using Domain.Model.Qualification.Entities;
using Domain.Repository;
using Moq;
using Xunit;

namespace Application.Tests.Services;

/// <summary>
/// Unit tests for QualificationService.
/// Models tests after PhysicalResourceServiceTest using mocked repository and a real mapper.
/// </summary>
public class QualificationServiceTest
{
    /// <summary>
    /// Repository mock for qualifications
    /// </summary>
    private readonly Mock<IQualificationRepository> _qualificationRepoMock;
    /// <summary>
    /// Mapper for converting between Qualification domain and DTOs
    /// </summary>
    private readonly QualificationMapper _qualificationMapper;
    /// <summary>
    /// Service under test
    /// </summary>
    private readonly QualificationService _service;

    /// <summary>
    /// Constructor to set up mocks and service for testing
    /// </summary>
    public QualificationServiceTest()
    {
        _qualificationRepoMock = new Mock<IQualificationRepository>();

        var qualFactoryMock = new Mock<IQualificationFactory>();
        _qualificationMapper = new QualificationMapper(qualFactoryMock.Object);

        _service = new QualificationService(_qualificationRepoMock.Object, _qualificationMapper);
    }

    /// <summary>
    /// Test GetAll returns empty list when repository is empty
    /// </summary>
    [Fact]
    public async Task GetAll_ReturnsEmpty_WhenRepositoryEmpty()
    {
        // Arrange
        _qualificationRepoMock.Setup(r => r.GetQualificationsAsync()).ReturnsAsync(new List<Qualification>());

        // Act
        var results = await _service.GetAll();

        // Assert
        Assert.Empty(results);
        _qualificationRepoMock.Verify(r => r.GetQualificationsAsync(), Times.Once);
    }

    /// <summary>
    /// Test GetByName returns null when qualification not found
    /// </summary>
    [Fact]
    public async Task GetByName_ReturnsNull_WhenNotFound()
    {
        // Arrange
        _qualificationRepoMock.Setup(r => r.GetQualificationByNameAsync(It.IsAny<string>())).ReturnsAsync((Qualification)null);

        // Act
        var res = await _service.GetByName("NonExisting");

        // Assert
        Assert.Null(res);
        _qualificationRepoMock.Verify(r => r.GetQualificationByNameAsync("NonExisting"), Times.Once);
    }

    /// <summary>
    /// Test Create returns error when qualification name already exists
    /// </summary>
    [Fact]
    public async Task Create_ReturnsError_WhenNameExists()
    {
        // Arrange
        // Use a valid name (only letters, at least two words) so validation passes and repository check is exercised
        var dto = new QualificationDto { QualificationId = "Q1", QualificationName = "Name One" };
        _qualificationRepoMock.Setup(r => r.QualificationExistsName(dto.QualificationName)).ReturnsAsync(true);

        // Act
        var (isSuccess, created, errors) = await _service.Create(dto);

        // Assert
        Assert.False(isSuccess);
        Assert.Null(created);
        Assert.NotEmpty(errors);
        Assert.Contains(errors, e => e.Contains("already exists"));
        _qualificationRepoMock.Verify(r => r.QualificationExistsName(dto.QualificationName), Times.Once);
    }

    /// <summary>
    /// Test Create returns error when qualification ID already exists
    /// </summary>
    [Fact]
    public async Task Create_ReturnsError_WhenIdExists()
    {
        // Arrange
        // Use a valid name so validation doesn't block the id-exists check
        var dto = new QualificationDto { QualificationId = "Q1", QualificationName = "Name One" };
        _qualificationRepoMock.Setup(r => r.QualificationExistsName(dto.QualificationName)).ReturnsAsync(false);
        _qualificationRepoMock.Setup(r => r.QualificationExistsId(dto.QualificationId)).ReturnsAsync(true);

        // Act
        var (isSuccess, created, errors) = await _service.Create(dto);

        // Assert
        Assert.False(isSuccess);
        Assert.Null(created);
        Assert.NotEmpty(errors);
        Assert.Contains(errors, e => e.Contains("QualificationId"));
        _qualificationRepoMock.Verify(r => r.QualificationExistsId(dto.QualificationId), Times.Once);
    }

    /// <summary>
    /// Test Create returns success when valid qualification provided
    /// </summary>
    [Fact]
    public async Task Create_ReturnsSuccess_WhenValid()
    {
        // Arrange
        var dto = new QualificationDto { QualificationId = "Q100", QualificationName = "Valid Name" };
        _qualificationRepoMock.Setup(r => r.QualificationExistsName(dto.QualificationName)).ReturnsAsync(false);
        _qualificationRepoMock.Setup(r => r.QualificationExistsId(dto.QualificationId)).ReturnsAsync(false);

        var createdDomain = new Qualification(dto.QualificationId, dto.QualificationName);
        createdDomain.Id = 55;

        _qualificationRepoMock.Setup(r => r.Add(It.IsAny<Qualification>())).ReturnsAsync(createdDomain);

        // Act
        var (isSuccess, createdDto, errors) = await _service.Create(dto);

        // Assert
        Assert.True(isSuccess);
        Assert.NotNull(createdDto);
        Assert.Empty(errors);
        Assert.Equal(dto.QualificationName, createdDto!.QualificationName);
        _qualificationRepoMock.Verify(r => r.Add(It.IsAny<Qualification>()), Times.Once);
    }

    /// <summary>
    /// Test Update returns NotFound when invalid ID provided
    /// </summary>
    [Fact]
    public async Task Update_ReturnsNotFound_WhenInvalidId()
    {
        // Arrange
        // Use a valid DTO so the path reaches the repository lookup and returns not found
        var dto = new QualificationDto { QualificationId = "QX", QualificationName = "Some Name" };
        _qualificationRepoMock.Setup(r => r.GetQualificationByQualificationIdAsync(It.IsAny<string>())).ReturnsAsync((Qualification)null);

        var errors = new List<string>();

        // Act
        var res = await _service.Update("badid", dto, errors);

        // Assert
        Assert.False(res);
        Assert.Contains("Not found", errors);
        _qualificationRepoMock.Verify(r => r.GetQualificationByQualificationIdAsync("badid"), Times.Once);
    }

    /// <summary>
    /// Test Update returns error when new name is taken by another qualification
    /// </summary>
    [Fact]
    public async Task Update_ReturnsError_WhenNameTakenByOther()
    {
        // Arrange
        var currentId = "QCUR";
        // Provide a valid multi-word name so validation passes and the repository duplicate-name branch is tested
        var dto = new QualificationDto { QualificationId = currentId, QualificationName = "Taken Name" };

        var existing = new Qualification(currentId, "Old Name");
        existing.Id = 10;

        var nameOwner = new Qualification("OTHER", "Taken Name");
        nameOwner.Id = 11;

        _qualificationRepoMock.Setup(r => r.GetQualificationByQualificationIdAsync(currentId)).ReturnsAsync(existing);
        _qualificationRepoMock.Setup(r => r.GetQualificationByNameAsync(dto.QualificationName)).ReturnsAsync(nameOwner);

        var errors = new List<string>();

        // Act
        var res = await _service.Update(currentId, dto, errors);

        // Assert
        Assert.False(res);
        Assert.Contains(errors, e => e.Contains("already exists"));
    }

    /// <summary>
    /// Test Update returns success when valid update provided
    /// </summary>
    [Fact]
    public async Task Update_ReturnsSuccess_WhenValid()
    {
        // Arrange
        var currentId = "QCUR2";
        var dto = new QualificationDto { QualificationId = currentId, QualificationName = "New Name" };

        var existing = new Qualification(currentId, "Old Name");
        existing.Id = 20;

        _qualificationRepoMock.Setup(r => r.GetQualificationByQualificationIdAsync(currentId)).ReturnsAsync(existing);
        _qualificationRepoMock.Setup(r => r.GetQualificationByNameAsync(dto.QualificationName)).ReturnsAsync((Qualification)null);
        
        _qualificationRepoMock.Setup(r => r.Update(currentId, It.IsAny<Qualification>(), It.IsAny<List<string>>())).ReturnsAsync((string _, Qualification q, List<string> _) => q);

        var errors = new List<string>();

        // Act
        var res = await _service.Update(currentId, dto, errors);

        // Assert
        Assert.True(res);
        Assert.Empty(errors);
        _qualificationRepoMock.Verify(r => r.Update(currentId, It.IsAny<Qualification>(), It.IsAny<List<string>>()), Times.Once);
    }
}