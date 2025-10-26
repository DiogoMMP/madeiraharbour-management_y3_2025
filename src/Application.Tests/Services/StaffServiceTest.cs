using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading.Tasks;
using Application.Services;
using DataModel.DTO;
using DataModel.Mapper;
using Domain.Model.Staff.Entities;
using Domain.Model.Staff.ValueObjects;
using Domain.Model.Qualification.Entities;
using Domain.Model.Shared;
using Domain.Repository;
using Moq;
using Xunit;

namespace Application.Tests.Services;

/// <summary>
/// Unit tests for StaffService.
/// These tests verify the service logic in isolation by mocking all external dependencies (repositories and mapper).
/// </summary>
public class StaffServiceTest
{
    /// <summary>
    /// Mocks for the repositories used by StaffService.
    /// </summary>
    private readonly Mock<IStaffRepository> _staffRepoMock;

    /// <summary>
    /// Mocks for the Qualification repository used by StaffService.
    /// </summary>
    private readonly Mock<IQualificationRepository> _qualificationRepoMock;
    /// <summary>
    /// Mocks for the Physical Resource repository used by StaffService.
    /// </summary>
    private readonly Mock<IPhysicalResourceRepository> _prRepoMock;

    /// <summary>
    /// The StaffService instance under test.
    /// </summary>
    private readonly StaffService _service;

    /// <summary>
    /// Constructor sets up the mocks and the service instance.
    /// </summary>
    public StaffServiceTest()
    {
        _staffRepoMock = new Mock<IStaffRepository>();
        _qualificationRepoMock = new Mock<IQualificationRepository>();
        _prRepoMock = new Mock<IPhysicalResourceRepository>();

        // Create a real StaffMapper like PhysicalResourceServiceTest does
        var qualFactoryMock = new Mock<Domain.Factories.IQualificationFactory>();
        var qualificationMapper = new QualificationMapper(qualFactoryMock.Object);
        var staffFactory = new Domain.Factories.StaffFactory();
        var staffMapper = new StaffMapper(staffFactory, qualificationMapper);

        _service = new StaffService(
            _staffRepoMock.Object,
            staffMapper,
            _qualificationRepoMock.Object,
            _prRepoMock.Object
        );
    }

    /// <summary>
    /// Helper to generate a valid Portuguese NIF (9 digits) given an 8-digit seed.
    /// </summary>
    /// <param name="eightDigits">
    /// The first 8 digits of the NIF.
    /// </param>
    /// <returns>
    /// A valid 9-digit NIF.
    /// </returns>
    /// <exception cref="ArgumentException">
    /// Thrown when the input is not exactly 8 digits.
    /// </exception>
    private static string MakeValidNif(string eightDigits)
    {
        var digits = eightDigits.Select(c => c - '0').ToArray();
        int size = 9;
        int checkSum = 0;
        for (int i = 0; i < size - 1; i++) checkSum += digits[i] * (size - i);
        int verificationDigit = 11 - (checkSum % 11);
        if (verificationDigit > 9) verificationDigit = 0;
        return eightDigits + verificationDigit.ToString();
    }

    /// <summary>
    /// Tests that GetAll returns an empty list when the repository has no Staff entries.
    /// </summary>
    [Fact]
    public async Task GetAll_ReturnsEmpty_WhenRepositoryEmpty()
    {
        // Arrange
        _staffRepoMock.Setup(r => r.GetStaffsAsync()).ReturnsAsync(Enumerable.Empty<Staff>());

        var result = (await _service.GetAll()).ToList();

        Assert.Empty(result);
        _staffRepoMock.Verify(r => r.GetStaffsAsync(), Times.Once);
    }

    [Fact]
    public async Task Create_ReturnsSuccess_WhenValid()
    {
        // Arrange
        var dto = new StaffDto
        {
            StaffMemberId = MakeValidNif("24967030"),
            StaffMemberName = "John Doe",
            Email = "john@example.com",
            PhoneNumber = "901222121",
            QualificationsList = new List<string>(),
            StaffMemberStatus = "Available",
            AssignedPhysicalResource = null,
            OperationalWindow = new Dictionary<string, string>()
        };

        var domainStaff = new Staff(new StaffMemberId(dto.StaffMemberId), new Name(dto.StaffMemberName),
            new Email(dto.Email), new PhoneNumber(dto.PhoneNumber));

        _qualificationRepoMock.Setup(q => q.GetQualificationsAsync()).ReturnsAsync(Enumerable.Empty<Qualification>());
        _staffRepoMock.Setup(r => r.StaffExistsId(dto.StaffMemberId)).ReturnsAsync(false);
        _staffRepoMock.Setup(r => r.StaffExistsEmail(dto.Email)).ReturnsAsync(false);
        _staffRepoMock.Setup(r => r.StaffExistsPhoneNumber(dto.PhoneNumber)).ReturnsAsync(false);
        _staffRepoMock.Setup(r => r.Add(It.IsAny<Staff>())).ReturnsAsync(domainStaff);

        // Act
        var (created, errors) = await _service.CreateAsync(dto);

        // Assert
        Assert.NotNull(created);
        Assert.Empty(errors);
        Assert.Equal(dto.StaffMemberId, created.StaffMemberId);
    }

    [Fact]
    public async Task Create_ReturnsFailure_WhenStaffIdOrContactExists()
    {
        // Arrange
        var dto = new StaffDto
        {
            StaffMemberId = MakeValidNif("24967025"),
            StaffMemberName = "John",
            Email = "exists@example.com",
            PhoneNumber = "901222128",
            QualificationsList = new List<string>(),
            StaffMemberStatus = "Available",
            AssignedPhysicalResource = null,
            OperationalWindow = new Dictionary<string, string>()
        };

        _qualificationRepoMock.Setup(q => q.GetQualificationsAsync()).ReturnsAsync(Enumerable.Empty<Qualification>());
        _staffRepoMock.Setup(r => r.StaffExistsId(dto.StaffMemberId)).ReturnsAsync(true);

        var (created1, errors1) = await _service.CreateAsync(dto);
        Assert.Null(created1);
        Assert.Contains(errors1, e => e.Contains("Staff with the provided StaffMemberId already exists"));

        _staffRepoMock.Setup(r => r.StaffExistsId(dto.StaffMemberId)).ReturnsAsync(false);
        _staffRepoMock.Setup(r => r.StaffExistsEmail(dto.Email)).ReturnsAsync(true);

        var (created2, errors2) = await _service.CreateAsync(dto);
        Assert.Null(created2);
        Assert.Contains(errors2, e => e.Contains("email"));

        _staffRepoMock.Setup(r => r.StaffExistsEmail(dto.Email)).ReturnsAsync(false);
        _staffRepoMock.Setup(r => r.StaffExistsPhoneNumber(dto.PhoneNumber)).ReturnsAsync(true);

        var (created3, errors3) = await _service.CreateAsync(dto);
        Assert.Null(created3);
        Assert.Contains(errors3, e => e.Contains("phone"));
    }

    [Fact]
    public async Task Update_ReturnsSuccess_WhenValid()
    {
        var currentId = MakeValidNif("24967026");
        var dto = new StaffDto
        {
            StaffMemberId = currentId,
            StaffMemberName = "Updated",
            Email = "updated@example.com",
            PhoneNumber = "901222129",
            QualificationsList = new List<string>(),
            StaffMemberStatus = "Available",
            AssignedPhysicalResource = null,
            OperationalWindow = new Dictionary<string, string>()
        };

        var currentDomain = new Staff(new StaffMemberId(currentId), new Name("Old"), new Email("old@example.com"), new PhoneNumber("901222130"));
        _staffRepoMock.Setup(r => r.GetStaffByStaffIdAsync(currentId)).ReturnsAsync(currentDomain);
        _qualificationRepoMock.Setup(q => q.GetQualificationsAsync()).ReturnsAsync(Enumerable.Empty<Qualification>());
        _prRepoMock.Setup(p => p.GetPhysicalResourceByIdAsync(It.IsAny<string>())).ReturnsAsync((Domain.Model.PhysicalResource.Entities.PhysicalResource)null);
        _staffRepoMock.Setup(r => r.Update(currentId, It.IsAny<Staff>(), It.IsAny<List<string>>())).ReturnsAsync((string _, Staff s, List<string> _) => s);

        var (updated, errors) = await _service.UpdateAsync(currentId, dto);

        Assert.NotNull(updated);
        Assert.Empty(errors);
    }

    [Fact]
    public async Task ActivateAndDeactivate_ChangeStatus()
    {
        var dtoA = new StaffDto(MakeValidNif("24967024"), "E", "e@example.com", "901222127", new List<string>(), "Unavailable", null, new Dictionary<string,string>());
        _staffRepoMock.Setup(r => r.Activate(It.IsAny<Staff>())).ReturnsAsync((Staff s) => { s.ChangeStatus(StaffMemberStatus.Available); return s; });
        var resA = await _service.ActivateAsync(dtoA);
        Assert.NotNull(resA);
        Assert.Equal("Available", resA.StaffMemberStatus);

        var dtoD = new StaffDto(MakeValidNif("24967023"), "D", "d@example.com", "901222126", new List<string>(), "Available", null, new Dictionary<string,string>());
        _staffRepoMock.Setup(r => r.Deactivate(It.IsAny<Staff>())).ReturnsAsync((Staff s) => { s.ChangeStatus(StaffMemberStatus.Unavailable); return s; });
        var resD = await _service.DeactivateAsync(dtoD);
        Assert.NotNull(resD);
        Assert.Equal("Unavailable", resD.StaffMemberStatus);
    }

    [Fact]
    public async Task GetByQualification_ReturnsFiltered_WhenFound()
    {
        var qualName = "Deck Crew";
        var qual = new Qualification("QX1","Deck Crew");
        _qualificationRepoMock.Setup(q => q.GetQualificationsAsync()).ReturnsAsync(new []{ qual });
        var domainStaff = new Staff(new StaffMemberId(MakeValidNif("24967022")), new Name("Decky"), new Email("decky@example.com"), new PhoneNumber("901222125"));
        domainStaff.AssignQualifications(new List<Qualification> { qual });
        _staffRepoMock.Setup(r => r.GetStaffsAsync()).ReturnsAsync(new []{ domainStaff });

        var res = (await _service.GetByQualificationAsync(new []{ qualName })).ToList();

        Assert.Single(res);
        Assert.Equal(domainStaff.GetStaffMemberId().Value, res[0].StaffMemberId);

        var empty = (await _service.GetByQualificationAsync(new string[0])).ToList();
        Assert.Empty(empty);
    }
}
