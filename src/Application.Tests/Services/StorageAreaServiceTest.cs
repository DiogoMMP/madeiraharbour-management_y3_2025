using System.Collections.Generic;
using System.Linq;
using System.Threading.Tasks;
using Application.Services;
using DataModel.DTO;
using DataModel.Mapper;
using Domain.Factories;
using Domain.Model.StorageArea.Entities;
using Domain.Model.StorageArea.ValueObjects;
using Domain.Model.Container.Entities;
using Domain.Model.Shared;
using Domain.Repository;
using Moq;
using Xunit;

namespace Application.Tests.Services
{
    public class StorageAreaServiceTest
    {
        private readonly Mock<IStorageAreaRepository> _repoMock;
        private readonly Mock<IDockRepository> _dockRepoMock;
        private readonly Mock<IStorageAreaFactory> _saFactoryMock;
        private readonly Mock<IContainerFactory> _containerFactoryMock;
        private readonly StorageAreaMapper _mapper;
        private readonly StorageAreaService _service;

        public StorageAreaServiceTest()
        {
            _repoMock = new Mock<IStorageAreaRepository>();
            _saFactoryMock = new Mock<IStorageAreaFactory>();
            _containerFactoryMock = new Mock<IContainerFactory>();
            _dockRepoMock = new Mock<IDockRepository>();

            // ContainerMapper requires an IContainerFactory; provide the mock's object
            var containerMapper = new ContainerMapper(_containerFactoryMock.Object);

            // StorageAreaMapper needs an IStorageAreaFactory and a ContainerMapper
            _mapper = new StorageAreaMapper(_saFactoryMock.Object, containerMapper);

            _service = new StorageAreaService(_repoMock.Object, _mapper, _dockRepoMock.Object);
        }

        [Fact]
        public async Task GetAll_ReturnsDtos()
        {
            // Arrange: create a domain storage area and have repository return it
            var saDomain = new StorageArea(
                StorageId.Create("SA00001"),
                new Ocuppancy(0),
                StorageType.FromString("yard"),
                new Capacity(10),
                Location.Create("L1"),
                new Rows(1),
                new Bays(1),
                new Tiers(1),
                new List<Container>());

            _repoMock.Setup(r => r.GetStorageAreasAsync()).ReturnsAsync(new[] { saDomain });

            // Act
            var result = (await _service.GetAll()).ToList();

            // Assert
            Assert.Single(result);
            Assert.Equal("SA00001", result[0].StorageId);
            _repoMock.Verify(r => r.GetStorageAreasAsync(), Times.Once);
        }

        [Fact]
        public async Task GetByStorageId_InvalidFormat_ReturnsNull()
        {
            // Arrange - invalid id format; no repo setup needed
            // Act
            var result = await _service.GetByStorageId("invalid-id");

            // Assert
            Assert.Null(result);
        }

        [Fact]
        public async Task Create_ReturnsFailure_WhenOcuppancyGECapacity()
        {
            // Arrange DTO with Ocuppancy >= Capacity
            var dto = new StorageAreaDto
            {
                StorageId = "SA00002",
                Ocuppancy = 10,
                Capacity = 10,
                StorageType = "Yard",
                Location = "L1",
                Rows = 1,
                Bays = 1,
                Tiers = 1
            };

            // Act
            var (isSuccess, created, errors) = await _service.Create(dto);

            // Assert
            Assert.False(isSuccess);
            Assert.Null(created);
            Assert.Contains(errors, e => e.Contains("Occupancy must be less than capacity"));
        }

        [Fact]
        public async Task Create_ReturnsFailure_WhenAlreadyExists()
        {
            var dto = new StorageAreaDto
            {
                StorageId = "SA00003",
                Ocuppancy = 0,
                Capacity = 10,
                StorageType = "Yard",
                Location = "L1",
                Rows = 1,
                Bays = 1,
                Tiers = 1
            };

            _repoMock.Setup(r => r.StorageAreaExistsStorageId(It.IsAny<StorageId>())).ReturnsAsync(true);

            var (isSuccess, created, errors) = await _service.Create(dto);

            Assert.False(isSuccess);
            Assert.Null(created);
            Assert.Contains(errors, e => e.Contains("already exists"));
            _repoMock.Verify(r => r.StorageAreaExistsStorageId(It.IsAny<StorageId>()), Times.Once);
        }

        [Fact]
        public async Task Create_ReturnsSuccess_WhenValid()
        {
            var dto = new StorageAreaDto
            {
                StorageId = "SA00004",
                Ocuppancy = 0,
                Capacity = 10,
                StorageType = "Yard",
                Location = "L1",
                Rows = 1,
                Bays = 1,
                Tiers = 1
            };

            _repoMock.Setup(r => r.StorageAreaExistsStorageId(It.IsAny<StorageId>())).ReturnsAsync(false);

            // The mapper will call the factory's NewStorageArea; configure factory to return a domain object
            var domain = new StorageArea(
                StorageId.Create(dto.StorageId),
                new Ocuppancy(dto.Ocuppancy),
                StorageType.FromString(dto.StorageType),
                new Capacity(dto.Capacity),
                Location.Create(dto.Location),
                new Rows(dto.Rows),
                new Bays(dto.Bays),
                new Tiers(dto.Tiers),
                new List<Container>());

            _saFactoryMock.Setup(f => f.NewStorageArea(It.IsAny<StorageId>(), It.IsAny<Ocuppancy>(), It.IsAny<StorageType>(), It.IsAny<Capacity>(), It.IsAny<Location>(), It.IsAny<Rows>(), It.IsAny<Bays>(), It.IsAny<Tiers>(), It.IsAny<List<Container>>()))
                         .Returns(domain);

            _repoMock.Setup(r => r.Register(It.IsAny<StorageArea>())).ReturnsAsync(domain);

            var (isSuccess, created, errors) = await _service.Create(dto);

            Assert.True(isSuccess);
            Assert.NotNull(created);
            Assert.Empty(errors);
            _repoMock.Verify(r => r.Register(It.IsAny<StorageArea>()), Times.Once);
        }

        [Fact]
        public async Task Update_ReturnsFalse_WhenNotFound()
        {
            var storageId = "SA00005";
            var dto = new StorageAreaDto
            {
                StorageId = storageId,
                Ocuppancy = 0,
                Capacity = 10,
                StorageType = "Yard",
                Location = "L1",
                Rows = 1,
                Bays = 1,
                Tiers = 1
            };

            _repoMock.Setup(r => r.GetStorageAreaByStorageIdAsync(It.IsAny<StorageId>())).ReturnsAsync((StorageArea)null);

            var errors = new List<string>();
            var result = await _service.Update(storageId, dto, errors);

            Assert.False(result);
            Assert.Contains(errors, e => e.Contains("Storage area not found"));
        }

        [Fact]
        public async Task SetDockDistance_InvalidDockName_ReturnsFalse()
        {
            var storageId = "SA00006";
            var (isSuccess, errors) = await _service.SetDockDistance(storageId, "", 1.0m);
            Assert.False(isSuccess);
            Assert.Contains(errors, e => e.Contains("Dock name cannot be empty"));
        }

        [Fact]
        public async Task AddContainer_InvalidContainerId_ReturnsFalse()
        {
            var storageId = "SA00007";
            var (isSuccess, errors) = await _service.AddContainer(storageId, "");
            Assert.False(isSuccess);
            Assert.Contains(errors, e => e.Contains("Container id cannot be empty"));
        }
    }
}