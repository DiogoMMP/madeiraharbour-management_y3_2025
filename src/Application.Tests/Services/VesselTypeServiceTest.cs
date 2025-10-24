using System.Collections.Generic;
using System.Linq;
using System.Threading.Tasks;
using Application.Services;
using DataModel.DTO;
using DataModel.Mapper;
using Domain.Factories;
using Domain.Model.VesselType.Entities;
using Domain.Model.VesselType.ValueObjects;
using Domain.Model.Shared;
using Domain.Repository;
using Moq;
using Xunit;

namespace Application.Tests.Services;

/// <summary>
/// Unit tests for VesselTypeService.
/// These tests verify the service logic in isolation by mocking all external dependencies (repositories and factory).
/// </summary>
public class VesselTypeServiceTest
{
    /// <summary>
    /// Mocks for the repositories used by VesselTypeService.
    /// </summary>
    private readonly Mock<IVesselTypeRepository> _vesselTypeRepoMock;
    
    /// <summary>
    /// The VesselTypeService instance under test.
    /// </summary>
    private readonly VesselTypeService _service;

    /// <summary>
    /// Constructor sets up the mocks and the service instance.
    /// </summary>
    public VesselTypeServiceTest()
    {
        _vesselTypeRepoMock = new Mock<IVesselTypeRepository>();

        // Use real mapper with simple factory to exercise mapping behaviour
        var factory = new VesselTypeFactory();
        var mapper = new VesselTypeMapper(factory);

        _service = new VesselTypeService(_vesselTypeRepoMock.Object, mapper);
    }

    /// <summary>
    /// Tests that GetAll calls the repository and mapper, returning the expected DTOs.
    /// </summary>
    [Fact]
    public async Task GetAll_ReturnsDto_WhenRepositoryReturnsList()
    {
        // Arrange
        var vtName = new VesselTypeName("Type A");
        var desc = new Description("desc");
        var cap = new Capacity(10);
        var rows = new Rows(2);
        var bays = new Bays(3);
        var tiers = new Tiers(1);

        var vt = new VesselType(vtName, desc, cap, rows, bays, tiers);
        vt.Id = 1;

        _vesselTypeRepoMock.Setup(r => r.GetVesselTypesAsync()).ReturnsAsync(new List<VesselType> { vt });

        // Act
        var result = (await _service.GetAll()).ToList();

        // Assert
        Assert.Single(result);
        Assert.Equal("Type A", result[0].VesselTypeName);
        _vesselTypeRepoMock.Verify(r => r.GetVesselTypesAsync(), Times.Once);
    }

    /// <summary>
    /// Tests that Create returns failure when a vessel type with the same name already exists.
    /// </summary>
    [Fact]
    public async Task Create_ReturnsFailure_WhenNameExists()
    {
        // Arrange
        var dto = new VesselTypeDTO("Existing", "desc", 5, 1, 1, 1);

        var existing = new VesselType(new VesselTypeName(dto.VesselTypeName), new Description(dto.Description), new Capacity(dto.Capacity), new Rows(dto.MaxRows), new Bays(dto.MaxBays), new Tiers(dto.MaxTiers));
        existing.Id = 10;

        _vesselTypeRepoMock.Setup(r => r.QueriesVesselTypeByName(dto.VesselTypeName)).ReturnsAsync(existing);

        // Act
        var (isSuccess, created, errors) = await _service.CreateAsync(dto);

        // Assert
        Assert.False(isSuccess);
        Assert.Null(created);
        Assert.NotEmpty(errors);
        Assert.Contains(errors, e => e.Contains("already exists"));
        _vesselTypeRepoMock.Verify(r => r.QueriesVesselTypeByName(dto.VesselTypeName), Times.Once);
    }

    /// <summary>
    /// Tests that Create returns success when a valid vessel type is provided.
    /// </summary>
    [Fact]
    public async Task Create_ReturnsSuccess_WhenValid()
    {
        // Arrange
        var dto = new VesselTypeDTO("NewType", "desc", 5, 1, 1, 1);

        _vesselTypeRepoMock.Setup(r => r.QueriesVesselTypeByName(dto.VesselTypeName)).ReturnsAsync((VesselType)null);

        // When repository adds, return a domain object representing created entity
        var createdDomain = new VesselType(new VesselTypeName(dto.VesselTypeName), new Description(dto.Description), new Capacity(dto.Capacity), new Rows(dto.MaxRows), new Bays(dto.MaxBays), new Tiers(dto.MaxTiers));
        createdDomain.Id = 99;
        _vesselTypeRepoMock.Setup(r => r.AddVesselType(It.IsAny<VesselType>())).ReturnsAsync(createdDomain);

        // Act
        var (isSuccess, createdDto, errors) = await _service.CreateAsync(dto);

        // Assert
        Assert.True(isSuccess);
        Assert.NotNull(createdDto);
        Assert.Equal(dto.VesselTypeName, createdDto!.VesselTypeName);
        Assert.Empty(errors);
        _vesselTypeRepoMock.Verify(r => r.QueriesVesselTypeByName(dto.VesselTypeName), Times.Once);
        _vesselTypeRepoMock.Verify(r => r.AddVesselType(It.IsAny<VesselType>()), Times.Once);
    }

    /// <summary>
    /// Tests that UpdAsync returns false when the original vessel type is not found.
    /// </summary>
    [Fact]
    public async Task UpdAsync_ReturnsFalse_WhenNotFound()
    {
        // Arrange
        string originalName = "DoesNotExist";
        var dto = new VesselTypeDTO(originalName, "desc", 1, 1, 1, 1);
        var errors = new List<string>();

        _vesselTypeRepoMock.Setup(r => r.QueriesVesselTypeByName(originalName)).ReturnsAsync((VesselType)null);

        // Act
        var result = await _service.UpdAsync(originalName, dto, errors);

        // Assert
        Assert.False(result);
        Assert.Contains(errors, e => e.Contains("Not found"));
        _vesselTypeRepoMock.Verify(r => r.QueriesVesselTypeByName(originalName), Times.Once);
    }

    /// <summary>
    /// Tests that UpdAsync returns false when there is a name conflict with another vessel type.
    /// </summary>
    [Fact]
    public async Task UpdAsync_ReturnsFalse_WhenNameConflict()
    {
        // Arrange
        string originalName = "TypeA";
        var dto = new VesselTypeDTO("NewName", "desc", 1, 1, 1, 1);
        var errors = new List<string>();

        var existing = new VesselType(new VesselTypeName(originalName), new Description("d"), new Capacity(1), new Rows(1), new Bays(1), new Tiers(1));
        existing.Id = 1;

        var other = new VesselType(new VesselTypeName(dto.VesselTypeName), new Description("d2"), new Capacity(1), new Rows(1), new Bays(1), new Tiers(1));
        other.Id = 2; // different id -> conflict

        _vesselTypeRepoMock.Setup(r => r.QueriesVesselTypeByName(originalName)).ReturnsAsync(existing);
        _vesselTypeRepoMock.Setup(r => r.QueriesVesselTypeByName(dto.VesselTypeName)).ReturnsAsync(other);

        // Act
        var result = await _service.UpdAsync(originalName, dto, errors);

        // Assert
        Assert.False(result);
        Assert.Contains(errors, e => e.Contains("already exists"));
        _vesselTypeRepoMock.Verify(r => r.QueriesVesselTypeByName(originalName), Times.Once);
        _vesselTypeRepoMock.Verify(r => r.QueriesVesselTypeByName(dto.VesselTypeName), Times.AtLeastOnce);
    }

    /// <summary>
    /// Tests that UpdAsync returns true when the vessel type is successfully updated.
    /// </summary>
    [Fact]
    public async Task UpdAsync_ReturnsTrue_WhenUpdated()
    {
        // Arrange
        string originalName = "TypeA";
        var dto = new VesselTypeDTO(originalName, "updated desc", 2, 2, 2, 2);
        var errors = new List<string>();

        var existing = new VesselType(new VesselTypeName(originalName), new Description("d"), new Capacity(1), new Rows(1), new Bays(1), new Tiers(1));
        existing.Id = 1;

        _vesselTypeRepoMock.Setup(r => r.QueriesVesselTypeByName(originalName)).ReturnsAsync(existing);
        // DTO uses the same name as originalName in this test, so both queries should return the existing entity
        _vesselTypeRepoMock.Setup(r => r.QueriesVesselTypeByName(dto.VesselTypeName)).ReturnsAsync(existing);

        var updated = new VesselType(new VesselTypeName(dto.VesselTypeName), new Description(dto.Description), new Capacity(dto.Capacity), new Rows(dto.MaxRows), new Bays(dto.MaxBays), new Tiers(dto.MaxTiers));
        updated.Id = existing.Id;

        _vesselTypeRepoMock.Setup(r => r.UpdateVesselType(It.IsAny<VesselType>(), originalName, It.IsAny<List<string>>())).ReturnsAsync(updated);

        // Act
        var result = await _service.UpdAsync(originalName, dto, errors);

        // Assert
        Assert.True(result);
        Assert.Empty(errors);
        // The service may call QueriesVesselTypeByName multiple times (validation + other checks),
        // so assert it was called at least once rather than exactly once.
        _vesselTypeRepoMock.Verify(r => r.QueriesVesselTypeByName(originalName), Times.AtLeastOnce);
        _vesselTypeRepoMock.Verify(r => r.UpdateVesselType(It.IsAny<VesselType>(), originalName, It.IsAny<List<string>>()), Times.Once);
    }
}