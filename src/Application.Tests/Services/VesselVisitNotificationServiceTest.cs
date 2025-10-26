using DataModel.Mapper;
using Domain.Factories;

namespace Application.Tests.Services;

using System.Collections.Generic;
using System.Linq;
using System.Threading.Tasks;
using Application.Services;
using DataModel.DTO;
using Domain.Repository;
using Moq;
using Xunit;

/// <summary>
/// Unit tests for the VesselVisitNotificationService class.
/// </summary>
public class VesselVisitNotificationServiceTest
{
    /// <summary>
    /// Mocks for the repositories used by the service
    /// </summary>
    private readonly Mock<IVesselVisitNotificationRepository> _vvnRepoMock;
    private readonly Mock<IVesselRepository> _vesselRepoMock;
    private readonly Mock<IDockRepository> _dockRepoMock;
    private readonly Mock<IPortAuthorityOfficerRepository> _paoRepoMock;
    private readonly Mock<IShippingAgentRepresentativeRepository> _repRepoMock;
    private readonly VesselVisitNotificationMapper _vvnMapper;

    /// <summary>
    /// Instance of the service being tested
    /// </summary>
    private readonly VesselVisitNotificationService _service;

    /// <summary>
    /// Constructor to set up mocks and the service instance
    /// </summary>
    public VesselVisitNotificationServiceTest()
    {
        _vvnRepoMock = new Mock<IVesselVisitNotificationRepository>();
        _vesselRepoMock = new Mock<IVesselRepository>();
        // _dockRepoMock is not used directly in tests; create a local mock below instead to avoid a readonly-field warning
        var dockRepoMockLocal = new Mock<IDockRepository>();
        _paoRepoMock = new Mock<IPortAuthorityOfficerRepository>();
        _repRepoMock = new Mock<IShippingAgentRepresentativeRepository>();

        // Build real mapper instances for constructor injection, but mock underlying factories
        var crewMemberMapper = new CrewMemberMapper(Mock.Of<ICrewMemberFactory>());
        var crewManifestMapper = new CrewManifestMapper(Mock.Of<ICrewManifestFactory>(), crewMemberMapper);
        var containerMapper = new ContainerMapper(Mock.Of<IContainerFactory>());
        var cargoManifestMapper = new CargoManifestMapper(Mock.Of<ICargoManifestFactory>(), containerMapper);
        var portAuthorityOfficerMapper = new PortAuthorityOfficerMapper(Mock.Of<IPortAuthorityOfficerFactory>());
        var shippingAgentMapper = new ShippingAgentMapper(Mock.Of<IShippingAgentFactory>());
        var shippingAgentRepresentativeMapper = new ShippingAgentRepresentativeMapper(Mock.Of<IShippingAgentRepresentativeFactory>(), shippingAgentMapper);
        var vesselTypeMapper = new VesselTypeMapper(new VesselTypeFactory());
        var dockMapper = new DockMapper(Mock.Of<IDockFactory>());
        var vesselMapper = new VesselMapper(Mock.Of<IVesselFactory>(), vesselTypeMapper, dockMapper, shippingAgentMapper);

        var vvnFactory = Mock.Of<IVesselVisitNotificationFactory>();
        // Use a real mapper instance here (methods are non-virtual so cannot be mocked)
        _vvnMapper = new VesselVisitNotificationMapper(
            vvnFactory,
            crewMemberMapper,
            crewManifestMapper,
            cargoManifestMapper,
            portAuthorityOfficerMapper,
            shippingAgentRepresentativeMapper,
            vesselMapper,
            dockMapper
        );

        _service = new VesselVisitNotificationService(
            _vvnRepoMock.Object,
            _vesselRepoMock.Object,
            dockRepoMockLocal.Object,
            _paoRepoMock.Object,
            _repRepoMock.Object,
            _vvnMapper
        );
    }

    /// <summary>
    /// Test for the GetAll method to ensure it calls the repository and mapper correctly
    /// </summary>
    [Fact]
    public async Task GetAll_CallsRepositoryAndMapper_ReturnsDto()
    {
        // Arrange
        var domains = new List<Domain.Model.VesselVisitNotification.Entities.VesselVisitNotification>();
        _vvnRepoMock.Setup(r => r.GetAllAsync()).ReturnsAsync(domains);

        // Act
        var result = (await _service.GetAll()).ToList();

        // Assert
        Assert.Empty(result);
        _vvnRepoMock.Verify(r => r.GetAllAsync(), Times.Once);
        // Mapper is real; when repository returns empty list the result should be empty as well
    }

    /// <summary>
    /// Test for the Register method to ensure it returns failure when the vessel is missing
    /// </summary>
    [Fact]
    public async Task Register_ReturnsFailure_WhenVesselMissing()
    {
        // Arrange
        var dto = new VesselVisitNotificationDTO
        {
            VesselVisitNotificationId = "2025-APRAM-000001",
            VesselIMO = "1234567",
            PortAuthorityOfficer = new PortAuthorityOfficerDTO { PortAuthorityOfficerId = "PAO001" },
            ShippingAgentRepresentative = "REP001"
        };

        // Vessel repository returns empty list -> vessel not found
        _vesselRepoMock.Setup(r => r.GetAllVtList()).ReturnsAsync(new List<Domain.Model.Vessel.Entities.Vessel>());

        // Representative and officers can be empty as service will fail early on vessel
        _paoRepoMock.Setup(r => r.GetOfficersAsync()).ReturnsAsync(new List<Domain.Model.PortAuthorityOfficer.Entities.PortAuthorityOfficer>());
        _repRepoMock.Setup(r => r.GetRepresentativesAsync()).ReturnsAsync(new List<Domain.Model.ShippingAgentRepresentative.Entities.ShippingAgentRepresentative>());

        // Act
        var (isSuccess, created, errors) = await _service.Register(dto);

        // Assert
        Assert.False(isSuccess);
        Assert.Null(created);
        Assert.Contains(errors, e => e.Contains("assigned vessel") || e.Contains("does not exist"));
        _vesselRepoMock.Verify(r => r.GetAllVtList(), Times.Once);
    }

    /// <summary>
    /// Test for the Approve method to ensure it returns false when the VVN is not found
    /// </summary>
    [Fact]
    public async Task Approve_ReturnsFalse_WhenVvnNotFound()
    {
        // Arrange
        var errors = new List<string>();
        var vvnId = "2025-APRAM-000001";
        _vvnRepoMock.Setup(r => r.GetByNotificationIdAsync(It.IsAny<Domain.Model.VesselVisitNotification.ValueObjects.VesselVisitNotificationId>()))
            .ReturnsAsync((Domain.Model.VesselVisitNotification.Entities.VesselVisitNotification)null);

        // Act
        var result = await _service.Approve(vvnId, "D00001", "PAO001", errors);

        // Assert
        Assert.False(result);
        Assert.Contains(errors, e => e.Contains("Vessel Visit Notification not found") || e.Contains("not found"));
        _vvnRepoMock.Verify(r => r.GetByNotificationIdAsync(It.IsAny<Domain.Model.VesselVisitNotification.ValueObjects.VesselVisitNotificationId>()), Times.Once);
    }
}