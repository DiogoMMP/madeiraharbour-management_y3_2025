using System.Collections.Generic;
using System.Linq;
using System.Threading.Tasks;
using Application.Services;
using DataModel.DTO;
using DataModel.Mapper;
using Domain.Factories;
using Domain.Model.Dock.Entities;
using Domain.Model.Dock.ValueObjects;
using Domain.Model.Shared;
using Domain.Model.VesselType.Entities;
using Domain.Model.VesselType.ValueObjects;
using Domain.Repository;
using Moq;
using Xunit;

namespace Application.Tests.Services
{
    /// <summary>
    /// Unit tests for DockService.
    /// These tests verify the service logic in isolation by mocking all external dependencies (repositories and factory).
    /// </summary>
    public class DockServiceTest
    {
        /// <summary>
        /// Mocks for the repositories used by DockService.
        /// </summary>
        private readonly Mock<IDockRepository> _dockRepoMock;
        private readonly Mock<IVesselTypeRepository> _vesselTypeRepoMock;
        
        /// <summary>
        /// The DockService instance under test.
        /// </summary>
        private readonly DockService _service;

        /// <summary>
        /// Constructor sets up the mocks and the service instance.
        /// </summary>
        public DockServiceTest()
        {
            _dockRepoMock = new Mock<IDockRepository>();
            _vesselTypeRepoMock = new Mock<IVesselTypeRepository>();

            // DockMapper requires an IDockFactory in its constructor — provide a simple mock.
            var dockFactoryMock = new Mock<IDockFactory>();
            DockMapper dockMapper = new DockMapper(dockFactoryMock.Object);

            _service = new DockService(
                _dockRepoMock.Object,
                _vesselTypeRepoMock.Object,
                dockMapper
            );
        }

        /// <summary>
        /// Tests that GetAll calls the repository and mapper, returning the expected DTOs.
        /// </summary>
        [Fact]
        public async Task GetAll_CallsRepositoryAndMapper_ReturnsDto()
        {
            // Arrange
            // When repository returns an empty list, service should also return an empty result.
            _dockRepoMock.Setup(r => r.GetDocksAsync()).ReturnsAsync([]);

            // Act
            var result = (await _service.GetAll()).ToList();

            // Assert
            Assert.Empty(result);
            _dockRepoMock.Verify(r => r.GetDocksAsync(), Times.Once);
            // Mapper is real, so we don't verify interactions with it.
        }

        /// <summary>
        /// Tests that Create returns failure when the dock name already exists.
        /// </summary>
        [Fact]
        public async Task Create_ReturnsFailure_WhenDockNameExists()
        {
            // Arrange
            var dto = new DockDTO
            {
                DockId = "D00001",
                DockName = "ExistingDock",
                VesselTypes = new List<string> { "TypeA" }
            };

            // Simulate that the name already exists in the repository
            _dockRepoMock.Setup(r => r.DockExistsName(It.IsAny<DockName>()))
                         .ReturnsAsync(true);

            // Act
            var (isSuccess, _, errors) = await _service.Create(dto);

            // Assert
            Assert.False(isSuccess);
            Assert.Contains(errors, e => e.Contains("already exists") && e.Contains(dto.DockName));
            _dockRepoMock.Verify(r => r.DockExistsName(It.IsAny<DockName>()), Times.Once);
        }

        /// <summary>
        /// Tests that Create returns failure when no valid vessel types are selected.
        /// </summary>
        [Fact]
        public async Task Create_ReturnsFailure_WhenNoValidVesselTypesSelected()
        {
            // Arrange
            var dto = new DockDTO
            {
                DockId = "D00002",
                DockName = "NewDock",
                VesselTypes = new List<string> { "UnknownType" }
            };

            _dockRepoMock.Setup(r => r.DockExistsName(It.IsAny<DockName>()))
                         .ReturnsAsync(false);
            _dockRepoMock.Setup(r => r.DockExistsDockId(It.IsAny<DockId>()))
                         .ReturnsAsync(false);

            // Act
            var (isSuccess, _, errors) = await _service.Create(dto);

            // Assert
            Assert.False(isSuccess);
            Assert.Contains(errors, e => e.Contains("At least one valid Vessel Type"));
            _vesselTypeRepoMock.Verify(v => v.GetVesselTypesAsync(), Times.Once);
        }

        /// <summary>
        /// Tests that Update returns false when the dock to update is not found.
        /// </summary>
        [Fact]
        public async Task Update_ReturnsFalse_WhenDockNotFound()
        {
            // Arrange
            var dockId = "D00003";
            var dto = new DockDTO
            {
                DockId = dockId,
                DockName = "SomeDock",
                VesselTypes = new List<string> { "TypeA" }
            };
            var errors = new List<string>();

            // Simulate repository returning null (dock not found)
            _dockRepoMock.Setup(r => r.GetDockByDockIdAsync(It.IsAny<DockId>()))
                         .ReturnsAsync((Dock)null);

            // Act
            var result = await _service.Update(dockId, dto, errors);

            // Assert
            Assert.False(result);
            Assert.Contains(errors, e => e.Contains("Dock not found"));
            _dockRepoMock.Verify(r => r.GetDockByDockIdAsync(It.IsAny<DockId>()), Times.Once);
        }

        /// <summary>
        /// Tests that Create returns success when a valid dock is provided.
        /// </summary>
        [Fact]
        public async Task Create_ReturnsSuccess_WhenValidDock()
        {
            // Arrange
            var dto = new DockDTO
            {
                DockId = "D00004",
                DockName = "ValidDock",
                Location = "HarborZoneA",
                Length = 120.0m,
                Depth = 10.0m,
                MaxDraft = 10.0m,
                VesselTypes = new List<string> { "CargoTypeA" }
            };

            _dockRepoMock.Setup(r => r.DockExistsName(It.IsAny<DockName>()))
                         .ReturnsAsync(false);
            _dockRepoMock.Setup(r => r.DockExistsDockId(It.IsAny<DockId>()))
                         .ReturnsAsync(false);

            // The vessel type exists in the repository

            VesselTypeName typeName = new VesselTypeName("CargoTypeA");
            Description description = new Description("desc");
            Capacity capacity = new Capacity(100);
            Rows maxRows = new Rows(10);
            Bays maxBays = new Bays(10);
            Tiers maxTiers = new Tiers(10);
            
            var existingVesselTypes = new List<VesselType>
            {
                new VesselType(typeName, description, capacity, maxRows, maxBays, maxTiers)
            };
            _vesselTypeRepoMock.Setup(v => v.GetVesselTypesAsync()).ReturnsAsync(existingVesselTypes);

            // Mock AddDock to simulate a successful creation
            
            DockId dockId = DockId.Create(dto.DockId);
            DockName dockName = DockName.Create(dto.DockName);
            Location dockLocation = Location.Create(dto.Location);
            Length dockLength = Length.Create(dto.Length);
            Depth dockDepth = Depth.Create(dto.Depth);
            MaxDraft maxDraft = MaxDraft.Create(dto.MaxDraft);
            
            var dockDomain = new Dock(dockId, dockName, dockLocation, dockLength, dockDepth, maxDraft, existingVesselTypes);
            _dockRepoMock.Setup(r => r.Register(It.IsAny<Dock>())).ReturnsAsync(dockDomain);

            // Act
            var (isSuccess, createdDock, errors) = await _service.Create(dto);

            // Assert
            Assert.True(isSuccess);
            Assert.NotNull(createdDock);
            Assert.Empty(errors);
            _dockRepoMock.Verify(r => r.Register(It.IsAny<Dock>()), Times.Once);
        }
    }
}
