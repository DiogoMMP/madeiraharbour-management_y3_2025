using System.Collections;
using System.Collections.Generic;
using System.Linq;
using System.Threading.Tasks;
using Domain.Model.Dock.ValueObjects;
using Domain.Model.Vessel.Entities;
using Domain.Model.Vessel.ValueObjects;
using Domain.Model.VesselType.ValueObjects;

namespace Application.Tests.Services
{
    using Application.Services;
    using DataModel.DTO;
    using DataModel.Mapper;
    using Domain.Factories;

    using Domain.Repository;
    using Moq;
    using Xunit;

    /// <summary>
    /// Unit tests for VesselService following the style of StaffServiceTest.
    /// Mocks repositories and uses real mappers/factories where convenient.
    /// </summary>
    public class VesselServiceTest
    {
        private readonly Mock<IVesselRepository> _vesselRepoMock;
        private readonly Mock<IDockRepository> _dockRepoMock;
        private readonly Mock<IVesselTypeRepository> _vesselTypeRepoMock;
        private readonly Mock<IShippingAgentRepository> _shippingAgentRepoMock;

        private readonly VesselService _service;

        public VesselServiceTest()
        {
            _vesselRepoMock = new Mock<IVesselRepository>();
            _dockRepoMock = new Mock<IDockRepository>();
            _vesselTypeRepoMock = new Mock<IVesselTypeRepository>();
            _shippingAgentRepoMock = new Mock<IShippingAgentRepository>();

            // Build real mapper like in StaffServiceTest: use concrete factories for nested mappers
            var vesselFactory = new VesselFactory();
            var vesselTypeMapper = new VesselTypeMapper(new VesselTypeFactory());
            var dockMapper = new DockMapper(new DockFactory());
            var shippingAgentMapper = new ShippingAgentMapper(new ShippingAgentFactory());
            var vesselMapper = new VesselMapper(vesselFactory, vesselTypeMapper, dockMapper, shippingAgentMapper);

            _service = new VesselService(_vesselRepoMock.Object, vesselMapper, _dockRepoMock.Object, _vesselTypeRepoMock.Object, _shippingAgentRepoMock.Object);
        }

        // Helper to create a sample VesselDto
        private static VesselDto MakeDto(string imo = "1234567", string name = "Vessel A", int size = 100, string typeName = "TypeA", string dockId = "D1", string shippingAgentId = "SA1")
        {
            return new VesselDto(imo, name, size, typeName, dockId, shippingAgentId);
        }

        // Helper to create a sample VesselType domain object
        private static Domain.Model.VesselType.Entities.VesselType MakeVesselType(string name = "TypeA")
        {
            return new Domain.Model.VesselType.Entities.VesselType(
                new VesselTypeName(name),
                new Domain.Model.Shared.Description("desc"),
                new Domain.Model.Shared.Capacity(1000),
                new Domain.Model.Shared.Rows(10),
                new Domain.Model.Shared.Bays(10),
                new Domain.Model.Shared.Tiers(5)
            );
        }

        // Helper to create a sample Dock domain object
        private static Domain.Model.Dock.Entities.Dock MakeDock(string dockId = "D1")
        {
            var vt = new List<Domain.Model.VesselType.Entities.VesselType> { MakeVesselType() };
            return new Domain.Model.Dock.Entities.Dock(new DockId(dockId), DockName.Create("Dock 1"), new Domain.Model.Shared.Location("") , Length.Create(100), Depth.Create(20), MaxDraft.Create(10), vt);
        }

        // Helper to create a sample ShippingAgent domain object
        private static Domain.Model.ShippingAgent.Entities.ShippingAgent MakeShippingAgent(string id = "SA1")
        {
            return new Domain.Model.ShippingAgent.Entities.ShippingAgent(new Domain.Model.ShippingAgent.ValueObjects.ShippingAgentId(id), new Domain.Model.Shared.Name("Agent"));
        }

        [Fact]
        public async Task GetAllVt_ReturnsEmpty_WhenRepositoryEmpty()
        {
            // Arrange
            // Return an actual List<Vessel> (empty) to avoid invalid cast from IEnumerable to List
            _vesselRepoMock.Setup(r => r.GetAllVtList()).ReturnsAsync(new List<Vessel>());

            // Act
            var result = await _service.GetAllVtAsync();

            // Assert
            Assert.NotNull(result);
            Assert.Empty(result);
            _vesselRepoMock.Verify(r => r.GetAllVtList(), Times.Once);
        }

        [Fact]
        public async Task CreateAsync_ReturnsSuccess_WhenValid()
        {
            // Arrange
            var dto = MakeDto();
            var vesselType = MakeVesselType(dto.VesselTypeName);
            var dock = MakeDock(dto.DockId);
            var shippingAgent = MakeShippingAgent(dto.ShippingAgentId);

            // When checking for existing imo, return null (no existing)
            _vesselRepoMock.Setup(r => r.QueriesVesselByImo(It.IsAny<IMO>())).ReturnsAsync((Vessel)null);
            _vesselTypeRepoMock.Setup(v => v.QueriesVesselTypeByName(It.IsAny<string>())).ReturnsAsync(vesselType);
            _dockRepoMock.Setup(d => d.GetDockByDockIdAsync(It.IsAny<DockId>())).ReturnsAsync(dock);
            _shippingAgentRepoMock.Setup(s => s.FindById(It.IsAny<Domain.Model.ShippingAgent.ValueObjects.ShippingAgentId>())).ReturnsAsync(shippingAgent);

            // When repository adds vessel, return a domain vessel built from dto
            var domainVessel = new VesselFactory().NewVessel(dto.IMO, dto.VesselName, dto.Size, vesselType, dock, shippingAgent);
            _vesselRepoMock.Setup(r => r.AddVessel(It.IsAny<Vessel>())).ReturnsAsync(domainVessel);

            // Act
            var (isSuccess, createdDto, errors) = await _service.CreateAsync(dto);

            // Assert
            Assert.True(isSuccess);
            Assert.NotNull(createdDto);
            Assert.Empty(errors);
            Assert.Equal(dto.IMO, createdDto!.IMO);
        }

        [Fact]
        public async Task CreateAsync_ReturnsFailure_WhenImoExists()
        {
            var dto = MakeDto();
            var existing = new Domain.Factories.VesselFactory().NewVessel(dto.IMO, dto.VesselName, dto.Size, MakeVesselType(dto.VesselTypeName), MakeDock(dto.DockId), MakeShippingAgent(dto.ShippingAgentId));
            _vesselRepoMock.Setup(r => r.QueriesVesselByImo(It.IsAny<IMO>())).ReturnsAsync(existing);

            var (isSuccess, createdDto, errors) = await _service.CreateAsync(dto);

            Assert.False(isSuccess);
            Assert.Null(createdDto);
            Assert.Contains(errors, e => e.Contains("already exists"));
        }

        [Fact]
        public async Task UpdateAsync_ReturnsSuccess_WhenValid()
        {
            // Arrange
            var currentImo = "2345674"; // valid IMO with correct check digit
            var dto = MakeDto(currentImo, "Updated Name");
            var vesselType = MakeVesselType(dto.VesselTypeName);
            var dock = MakeDock(dto.DockId);
            var shippingAgent = MakeShippingAgent(dto.ShippingAgentId);

            var existingDomain = new VesselFactory().NewVessel(currentImo, "Old Name", 50, vesselType, dock, shippingAgent);
            existingDomain.Id = 1;

            _vesselRepoMock.Setup(r => r.QueriesVesselByImo(It.IsAny<IMO>())).ReturnsAsync(existingDomain);
            _vesselTypeRepoMock.Setup(v => v.QueriesVesselTypeByName(It.IsAny<string>())).ReturnsAsync(vesselType);
            _dockRepoMock.Setup(d => d.GetDockByDockIdAsync(It.IsAny<DockId>())).ReturnsAsync(dock);
            _shippingAgentRepoMock.Setup(s => s.FindById(It.IsAny<Domain.Model.ShippingAgent.ValueObjects.ShippingAgentId>())).ReturnsAsync(shippingAgent);
            _vesselRepoMock.Setup(r => r.UpdateVessel(It.IsAny<Vessel>(), It.IsAny<IMO>(), It.IsAny<List<string>>())).ReturnsAsync((Vessel v, IMO _, List<string> _) => v);

            // Act
            var result = await _service.UpdAsync(currentImo, dto, new List<string>());

            // Assert
            Assert.True(result);
        }

        [Fact]
        public async Task GetVesselByTypeAsync_Returns_Filtered_WhenFound()
        {
            var typeName = "TypeA";
            var vesselType = MakeVesselType(typeName);
            var dock = MakeDock();
            var shippingAgent = MakeShippingAgent();
            var domainVessel = new VesselFactory().NewVessel("3456781", "Vessel X", 10, vesselType, dock, shippingAgent);

            _vesselRepoMock.Setup(r => r.QueriesVesselsByType(It.IsAny<VesselTypeName>())).ReturnsAsync(new []{ domainVessel });

            var res = (await _service.GetVesselByTypeAsync(typeName)).ToList();

            Assert.Single((IEnumerable)res);
            Assert.Equal(domainVessel.GetVesselImo().Value, res[0].IMO);
        }
    }
}