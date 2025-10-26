using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading.Tasks;
using Application.Services;
using DataModel.DTO;
using DataModel.Mapper;
using Domain.Factories;
using Domain.Model.Dock.Entities;
using Domain.Model.Dock.ValueObjects;
using Domain.Model.PhysicalResource.Entities;
using Domain.Model.PhysicalResource.ValueObjects;
using Domain.Model.Qualification.Entities;
using Domain.Model.Shared;
using Domain.Repository;
using Moq;
using Xunit;

namespace Application.Tests.Services
{
    /// <summary>
    /// Unit tests for PhysicalResourceService.
    /// Tests mock external dependencies and exercise service behaviour.
    /// </summary>
    public class PhysicalResourceServiceTest
    {
        private readonly Mock<IPhysicalResourceRepository> _prRepoMock;
        private readonly Mock<IQualificationRepository> _qualificationRepoMock;
        private readonly Mock<IDockRepository> _dockRepoMock;
        private readonly Mock<IStorageAreaRepository> _storageAreaRepoMock;
        private readonly PhysicalResourceMapper _mapper;
        private readonly PhysicalResourceService _service;

        public PhysicalResourceServiceTest()
        {
            _prRepoMock = new Mock<IPhysicalResourceRepository>();
            _qualificationRepoMock = new Mock<IQualificationRepository>();
            _dockRepoMock = new Mock<IDockRepository>();
            _storageAreaRepoMock = new Mock<IStorageAreaRepository>();
            var dockFactoryMock = new Mock<IDockFactory>();
            var storageAreaFactoryMock = new Mock<IStorageAreaFactory>();
            // Use a real mapper instance (PhysicalResourceMapper methods are not virtual and cannot be mocked by Moq)
            _mapper = new PhysicalResourceMapper(dockFactoryMock.Object, storageAreaFactoryMock.Object);

            _service = new PhysicalResourceService(
                _prRepoMock.Object,
                _qualificationRepoMock.Object,
                _mapper,
                _dockRepoMock.Object,
                _storageAreaRepoMock.Object
            );
        }

        [Fact]
        public async Task CreateAsync_ReturnsError_WhenPhysicalResourceIdMissing()
        {
            // Arrange
            var dto = new PhysicalResourceCreateDto
            {
                PhysicalResourceId = "",
                Description = "desc",
            };

            // Act
            var (created, errors) = await _service.CreateAsync(dto);

            // Assert
            Assert.Null(created);
            Assert.NotEmpty(errors);
            Assert.Contains(errors, e => e.Contains("PhysicalResourceId is required"));
        }

        [Fact]
        public async Task CreateAsync_ReturnsError_WhenQualificationMissing()
        {
            // Arrange
            var dto = new PhysicalResourceCreateDto
            {
                PhysicalResourceId = "PR001",
                Description = "desc",
                QualificationsNames = new List<string> { "NonExistentQualification" }
            };

            // Setup qualification repo to return null for name
            _qualificationRepoMock.Setup(q => q.GetQualificationByNameAsync("NonExistentQualification"))
                .ReturnsAsync((Qualification)null);

            // Act
            var (created, errors) = await _service.CreateAsync(dto);

            // Assert
            Assert.Null(created);
            Assert.NotEmpty(errors);
            Assert.Contains(errors, e => e.Contains("does not exist"));
            _qualificationRepoMock.Verify(q => q.GetQualificationByNameAsync("NonExistentQualification"), Times.AtLeastOnce);
        }

        [Fact]
        public async Task CreateAsync_ReturnsSuccess_WhenValid()
        {
            // Arrange
            var dto = new PhysicalResourceCreateDto
            {
                PhysicalResourceId = "PR002",
                Description = "desc",
                QualificationsNames = new List<string> { "Q1" },
                AssignedDockName = "DockA"
            };

            // Prepare qualification domain object returned by repo
            var qual = new Qualification("Q1", "Qualification test");
            qual.Id = 1;
            _qualificationRepoMock.Setup(q => q.GetQualificationByNameAsync("Q1")).ReturnsAsync(qual);

            // Prepare dock repository to return a Dock for the assigned dock name
            var dockDomain = new Dock(DockId.Create("D00001"), DockName.Create("DockA"), Location.Create("Loc"), Length.Create(10m), Depth.Create(5m), MaxDraft.Create(3m), new List<Domain.Model.VesselType.Entities.VesselType>());
            _dockRepoMock.Setup(d => d.GetDockByNameAsync(It.IsAny<DockName>())).ReturnsAsync(dockDomain);

            // Setup mapper to map domain to dto when service receives created domain from repo
            var createdDomain = new PhysicalResource(new PhysicalResourceId("PR002"), new Description("desc"), OperationalCapacity.ForGeneric(1), PhysicalResourceType.Other, new SetupTime(0));
            createdDomain.Id = 100;

            _prRepoMock.Setup(r => r.Add(It.IsAny<PhysicalResource>())).ReturnsAsync(createdDomain);
            
            // Act
            var (created, errors) = await _service.CreateAsync(dto);

            // Assert
            Assert.NotNull(created);
            Assert.Empty(errors);
            Assert.Equal("PR002", created.PhysicalResourceId);
            _qualificationRepoMock.Verify(q => q.GetQualificationByNameAsync("Q1"), Times.Once);
            _prRepoMock.Verify(r => r.Add(It.IsAny<PhysicalResource>()), Times.Once);
        }

        [Fact]
        public async Task GetAllAsync_ReturnsEmpty_WhenRepositoryEmpty()
        {
            // Arrange
            _prRepoMock.Setup(r => r.GetPhysicalResourcesAsync()).ReturnsAsync(new List<PhysicalResource>());

            // Act
            var (results, errors) = await _service.GetAllAsync();

            // Assert
            Assert.Empty(results);
            Assert.Empty(errors);
            _prRepoMock.Verify(r => r.GetPhysicalResourcesAsync(), Times.Once);
        }

        [Fact]
        public async Task GetByIdAsync_ReturnsNotFound_WhenInvalidId()
        {
            // Arrange
            _prRepoMock.Setup(r => r.GetPhysicalResourceByIdAsync(It.IsAny<string>())).ReturnsAsync((PhysicalResource)null);

            // Act
            var (result, errors) = await _service.GetByIdAsync("badid");

            // Assert
            Assert.Null(result);
            Assert.Contains("Not found", errors);
            _prRepoMock.Verify(r => r.GetPhysicalResourceByIdAsync("badid"), Times.Once);
        }
    }
}
