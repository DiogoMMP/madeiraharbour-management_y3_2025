using DataModel.DTO;
using IntegrationTests.Helpers;
using System.Net;
using System.Net.Http.Json;
using JetBrains.Annotations;
using Xunit;

namespace IntegrationTests.Tests;

/// <summary>
/// Integration tests for the <see cref="Api.routes.StaffController"/>.
/// </summary>
[TestSubject(typeof(Api.routes.StaffController))]
public class StaffControllerTest : IClassFixture<CustomFactory>
{
    /// <summary>
    /// The factory for creating the test server and client.
    /// </summary>
    private readonly CustomFactory _factory;

    /// <summary>
    /// Constructor for the test class.
    /// </summary>
    /// <param name="factory">
    /// The custom factory for creating the test server and client.
    /// </param>
    public StaffControllerTest(CustomFactory factory)
    {
        _factory = factory;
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
        for (int i = 0; i < size - 1; i++)
        {
            checkSum += digits[i] * (size - i);
        }
        int verificationDigit = 11 - (checkSum % 11);
        if (verificationDigit > 9) verificationDigit = 0;
        return eightDigits + verificationDigit.ToString();
    }

    /// <summary>
    /// Test that creating a Staff member and then retrieving it by ID works as expected.
    /// </summary>
    [Fact]
    public async Task Create_Then_GetById_ReturnsCreatedAndOk()
    {
        // Arrange
        var client = _factory.CreateClient();
        var id = MakeValidNif("30000001");
        var dto = new StaffDto(id, "Alice", "alice+test1@example.com", "912345678", new List<string>(), "Available", null, new Dictionary<string,string>());
        // Act
        var createResp = await client.PostAsJsonAsync("/api/Staff", dto);
        var getResp = await client.GetAsync($"/api/Staff/{id}");
        var got = await getResp.Content.ReadFromJsonAsync<StaffDto>();

        // Assert
        Assert.Equal(HttpStatusCode.Created, createResp.StatusCode);
        Assert.Equal(HttpStatusCode.OK, getResp.StatusCode);
        Assert.NotNull(got);
        Assert.Equal(dto.StaffMemberName, got.StaffMemberName);
        Assert.Equal(dto.Email, got.Email);
    }

    /// <summary>
    /// Test that creating a duplicate Staff member returns BadRequest.
    /// </summary>
    [Fact]
    public async Task Create_Duplicate_ReturnsBadRequest()
    {
        // Arrange
        var client = _factory.CreateClient();
        var id = MakeValidNif("30000002");
        var dto = new StaffDto(id, "Bob", "bob+dup@example.com", "912345679", new List<string>(), "Available", null, new Dictionary<string,string>());

        // Act
        var r1 = await client.PostAsJsonAsync("/api/Staff", dto);
        var r2 = await client.PostAsJsonAsync("/api/Staff", dto);

        // Assert
        Assert.Equal(HttpStatusCode.Created, r1.StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, r2.StatusCode);
    }

    /// <summary>
    /// Test that getting all Staff members and getting by name returns expected results.
    /// </summary>
    /// <exception cref="InvalidOperationException">
    /// Thrown when the expected staff members are not found.
    /// </exception>
    [Fact]
    public async Task GetAll_And_GetByName_ReturnsExpected()
    {
        // Arrange
        var client = _factory.CreateClient();
        var id1 = MakeValidNif("30000003");
        var id2 = MakeValidNif("30000004");
        var dto1 = new StaffDto(id1, "Carol", "carol@example.com", "912345680", new List<string>(), "Available", null, new Dictionary<string,string>());
        var dto2 = new StaffDto(id2, "Carol", "carol2@example.com", "912345681", new List<string>(), "Available", null, new Dictionary<string,string>());

        // Act
        await client.PostAsJsonAsync("/api/Staff", dto1);
        await client.PostAsJsonAsync("/api/Staff", dto2);
        var allResp = await client.GetAsync("/api/Staff");
        var all = await allResp.Content.ReadFromJsonAsync<IEnumerable<StaffDto>>();
        var byNameResp = await client.GetAsync($"/api/Staff/name/{Uri.EscapeDataString("Carol")}");
        var byName = await byNameResp.Content.ReadFromJsonAsync<IEnumerable<StaffDto>>();

        // Assert
        Assert.Equal(HttpStatusCode.OK, allResp.StatusCode);
        Assert.True(all != null && all.Count() >= 2);
        Assert.Equal(HttpStatusCode.OK, byNameResp.StatusCode);
        Assert.Contains(byName ?? throw new InvalidOperationException(), s => s.StaffMemberId == id1);
        Assert.Contains(byName, s => s.StaffMemberId == id2);
    }

    /// <summary>
    /// Test that querying staff by invalid status returns BadRequest.
    /// </summary>
    [Fact]
    public async Task GetByStatus_Invalid_ReturnsBadRequest()
    {
        // Arrange
        var client = _factory.CreateClient();
        
        // Act
        var resp = await client.GetAsync("/api/Staff/status/NotAStatus");
        
        // Assert
        Assert.Equal(HttpStatusCode.BadRequest, resp.StatusCode);
    }

    /// <summary>
    /// Test that querying staff by qualification names with no parameters returns BadRequest.
    /// </summary>
    [Fact]
    public async Task GetByQualificationNames_NoParam_ReturnsBadRequest()
    {
        // Arrange
        var client = _factory.CreateClient();
        
        // Act
        var resp = await client.GetAsync("/api/Staff/by-qualification-names");
        
        // Assert
        Assert.Equal(HttpStatusCode.BadRequest, resp.StatusCode);
    }

    /// <summary>
    /// Test that querying staff by invalid qualification names returns BadRequest.
    /// </summary>
    [Fact]
    public async Task GetByQualificationNames_InvalidQualification_ReturnsBadRequest()
    {
        // Arrange
        var client = _factory.CreateClient();
        
        //Act
        var resp = await client.GetAsync($"/api/Staff/by-qualification-names?qualificationNames={Uri.EscapeDataString("NoSuchQual")}");
        
        // Assert
        Assert.Equal(HttpStatusCode.BadRequest, resp.StatusCode);
    }

    /// <summary>
    /// Test that getting qualifications by staff ID returns an empty list when none exist.
    /// </summary>
    [Fact]
    public async Task GetQualificationsByStaffId_ReturnsEmptyList_WhenNone()
    {
        // Arrange
        var client = _factory.CreateClient();
        var id = MakeValidNif("30000005");
        var dto = new StaffDto(id, "Eve", "eve@example.com", "912345682", new List<string>(), "Available", null, new Dictionary<string,string>());
        
        // Act
        await client.PostAsJsonAsync("/api/Staff", dto);
        var resp = await client.GetAsync($"/api/Staff/{id}/qualifications");
        var quals = await resp.Content.ReadFromJsonAsync<IEnumerable<string>>();
        
        // Assert
        Assert.Equal(HttpStatusCode.OK, resp.StatusCode);
        Assert.NotNull(quals);
        Assert.Empty(quals);
    }

    /// <summary>
    /// Test that updating a non-existent Staff member returns NotFound.
    /// </summary>
    [Fact]
    public async Task Update_NotFound_ReturnsNotFound()
    {
        // Arrange
        var client = _factory.CreateClient();
        var non = "nonexistentid";
        var dto = new StaffDto(non, "Nobody", "no@example.com", "912345683", new List<string>(), "Available", null, new Dictionary<string,string>());
        
        // Act
        var resp = await client.PutAsJsonAsync($"/api/Staff/update/{non}", dto);
        
        // Assert
        Assert.Equal(HttpStatusCode.NotFound, resp.StatusCode);
    }

    /// <summary>
    /// Test that updating an existing Staff member works as expected.
    /// </summary>
    [Fact]
    public async Task Update_Succeeds_WhenValid()
    {
        // Arrange
        var client = _factory.CreateClient();
        var id = MakeValidNif("30000006");
        var dto = new StaffDto(id, "Frank", "frank@example.com", "912345684", new List<string>(), "Available", null, new Dictionary<string,string>());
        
        // Act
        var create = await client.PostAsJsonAsync("/api/Staff", dto);
        var updated = new StaffDto(id, "Frank New", dto.Email, dto.PhoneNumber, new List<string>(), dto.StaffMemberStatus, null, dto.OperationalWindow);
        var resp = await client.PutAsJsonAsync($"/api/Staff/update/{id}", updated);
        var refreshed = await resp.Content.ReadFromJsonAsync<StaffDto>();

        // Assert
        Assert.Equal(HttpStatusCode.Created, create.StatusCode);
        Assert.Equal(HttpStatusCode.OK, resp.StatusCode);
        Assert.NotNull(refreshed);
        Assert.Equal("Frank New", refreshed.StaffMemberName);
    }

    /// <summary>
    /// Test that deactivating and then activating a Staff member works as expected.
    /// </summary>
    [Fact]
    public async Task Deactivate_Activate_Workflow()
    {
        // Arrange
        var client = _factory.CreateClient();
        var id = MakeValidNif("30000007");
        var dto = new StaffDto(id, "Gina", "gina@example.com", "912345685", new List<string>(), "Available", null, new Dictionary<string,string>());
       
        // Act
        var create = await client.PostAsJsonAsync("/api/Staff", dto);
        var deact = await client.PutAsync($"/api/Staff/deactivate/{id}", null);
        var deactDto = await deact.Content.ReadFromJsonAsync<StaffDto>();
        var act = await client.PutAsync($"/api/Staff/activate/{id}", null);
        var actDto = await act.Content.ReadFromJsonAsync<StaffDto>();

        // Assert
        Assert.Equal(HttpStatusCode.Created, create.StatusCode);
        Assert.Equal(HttpStatusCode.OK, deact.StatusCode);
        Assert.NotNull(deactDto);
        Assert.Equal("Unavailable", deactDto.StaffMemberStatus);
        Assert.Equal(HttpStatusCode.OK, act.StatusCode);
        Assert.NotNull(actDto);
        Assert.Equal("Available", actDto.StaffMemberStatus);
    }

    /// <summary>
    /// Test that querying staff by status returns the expected results.
    /// </summary>
    [Fact]
    public async Task GetByStatus_ReturnsOk_WhenValid()
    {
        // Arrange
        var client = _factory.CreateClient();
        var id = MakeValidNif("30000008");
        var dto = new StaffDto(id, "Hank", "hank@example.com", "912345686", new List<string>(), "Available", null, new Dictionary<string,string>());
        
        // Act
        var create = await client.PostAsJsonAsync("/api/Staff", dto);
        var resp = await client.GetAsync($"/api/Staff/status/{Uri.EscapeDataString("Available")}");
        var list = await resp.Content.ReadFromJsonAsync<IEnumerable<StaffDto>>();

        // Assert
        Assert.Equal(HttpStatusCode.Created, create.StatusCode);
        Assert.Equal(HttpStatusCode.OK, resp.StatusCode);
        Assert.Contains(list ?? [], s => s.StaffMemberId == id);
    }

    /// <summary>
    /// Test that querying staff by qualification names returns the expected results.
    /// </summary>
    [Fact]
    public async Task GetByQualificationNames_Valid_ReturnsOk()
    {
        // Arrange
        var client = _factory.CreateClient();
        var qualDto = new QualificationDto("QTEST01", "Test Qual");
        var id = MakeValidNif("30000009");
        var staffDto = new StaffDto(id, "Ivy", "ivy@example.com", "912345687", new List<string>{"Test Qual"}, "Available", null, new Dictionary<string,string>());
        
        // Act
        var qualCreate = await client.PostAsJsonAsync("/api/Qualification", qualDto);
        var create = await client.PostAsJsonAsync("/api/Staff", staffDto);
        var resp = await client.GetAsync($"/api/Staff/by-qualification-names?qualificationNames={Uri.EscapeDataString("Test Qual")}");
        var list = await resp.Content.ReadFromJsonAsync<IEnumerable<StaffDto>>();

        // Assert
        Assert.Equal(HttpStatusCode.Created, qualCreate.StatusCode);
        Assert.Equal(HttpStatusCode.Created, create.StatusCode);
        Assert.Equal(HttpStatusCode.OK, resp.StatusCode);
        Assert.Contains(list ?? Enumerable.Empty<StaffDto>(), s => s.StaffMemberId == id);
    }

    /// <summary>
    /// Test that creating a Staff member with an invalid NIF returns InternalServerError.
    /// </summary>
    [Fact]
    public async Task Create_InvalidNif_ReturnsInternalServerError()
    {
        // Arrange
        var client = _factory.CreateClient();
        var dto = new StaffDto("100000000", "InvalidNif", "invalidnif@example.com", "900000000", new List<string>(), "Available", null, new Dictionary<string,string>());

        // Act
        var resp = await client.PostAsJsonAsync("/api/Staff", dto);
        
        // Assert
        Assert.Equal(HttpStatusCode.InternalServerError, resp.StatusCode);
    }

    /// <summary>
    /// Test that creating a Staff member with an invalid operational window throws and returns InternalServerError.
    /// </summary>
    [Fact]
    public async Task Create_InvalidOperationalWindow_ThrowsAndReturnsInternalServerError()
    {
        // Arrange
        var client = _factory.CreateClient();
        var id = MakeValidNif("30000010");
        var op = new Dictionary<string, string>
        {
            { "Monday", "07:00-10:00;invalid-interval" }
        };
        var dto = new StaffDto(id, "OpFail", "opfail@example.com", "900000001", new List<string>(), "Available", null, op);

        // Act
        var resp = await client.PostAsJsonAsync("/api/Staff", dto);
        
        // Assert
        Assert.Equal(HttpStatusCode.InternalServerError, resp.StatusCode);
    }

    /// <summary>
    /// Test that creating a Staff member with an invalid status returns InternalServerError.
    /// </summary>
    [Fact]
    public async Task Create_InvalidStatus_ReturnsInternalServerError()
    {
        // Arrange
        var client = _factory.CreateClient();
        var id = MakeValidNif("30000011");
        var dto = new StaffDto(id, "BadStatus", "badstatus@example.com", "900000002", new List<string>(), "NotAValidStatus", null, new Dictionary<string,string>());

        // Act
        var resp = await client.PostAsJsonAsync("/api/Staff", dto);
        
        // Assert
        Assert.Equal(HttpStatusCode.InternalServerError, resp.StatusCode);
    }
}