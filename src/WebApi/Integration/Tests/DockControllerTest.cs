using DataModel.DTO;
using IntegrationTests.Helpers;

namespace IntegrationTests.Tests;

using JetBrains.Annotations;
using System.Net;
using System.Net.Http.Json;
using System.Collections.Generic;
using Xunit;

/// <summary>
/// Integration tests for the <see cref="Api.routes.DockController"/>.
/// These tests run the full ASP.NET pipeline using <see cref="WebApplicationFactory{Program}"/>
/// with an in-memory <see cref="DatabaseContext"/> so repository and service code execute
/// against a real EF Core DbContext (in-memory provider).
/// <para/>
/// Test structure:
/// - The nested <see cref="CustomFactory"/> configures DI so the app uses an InMemory DB.
/// - Each test creates an <see cref="HttpClient"/> from the factory and exercises controller endpoints
///   (POST, GET, PUT) asserting on HTTP status codes and returned DTO payloads.
/// </summary>
[TestSubject(typeof(Api.routes.DockController))]
public class DockControllerTest : IClassFixture<CustomFactory>
{
    
    /// <summary>
    /// The factory for creating the test server and client.
    /// </summary>
    private readonly CustomFactory _factory;

    /// <summary>
    /// Constructor for the test class.
    /// </summary>
    public DockControllerTest(CustomFactory factory)
    {
        _factory = factory;
    }

    /// <summary>
    /// Test that creating a Dock returns Created status.
    /// </summary>
    [Fact]
    public async Task CreateDock_ReturnsCreated()
    {
        var client = _factory.CreateClient();

        // Arrange - create a valid VesselType first
        var vesselType = new VesselTypeDTO("VT12345", "desc", 1000, 10, 10, 10);
        var vtResp = await client.PostAsJsonAsync("/api/VesselType/Create_VesselType", vesselType);
        Assert.True(vtResp.IsSuccessStatusCode, $"VesselType creation failed: {await vtResp.Content.ReadAsStringAsync()}");

        var dto = new DockDTO("D00001", "Initial Dock", "SomeLocation", 100.0m, 20.0m,
            10.0m, new List<string> { "VT12345" });

        // Act
        var resp = await client.PostAsJsonAsync("/api/Dock", dto);
        Assert.Equal(HttpStatusCode.Created, resp.StatusCode);
    }


    /// <summary>
    /// Test that getting a Dock by DockId returns OK when the Dock exists.
    /// </summary>
    [Fact]
    public async Task GetByDockId_ReturnsOk_WhenDockExists()
    {
        var client = _factory.CreateClient();

        var dto = new DockDTO("D00001", "Initial Dock", "SomeLocation", 100.0m, 20.0m,
            10.0m, new List<string> { "VT12345" });
        await client.PostAsJsonAsync("/api/Dock", dto);

        var resp = await client.GetAsync("/api/Dock/D00001");

        Assert.Equal(HttpStatusCode.OK, resp.StatusCode);
        var result = await resp.Content.ReadFromJsonAsync<DockDTO>();

        if (result == null)
        {
            throw new Exception("Dock not found");
        }
        
        Assert.Equal("Initial Dock", result.DockName);
    }

    /// <summary>
    /// Test that getting a Dock by name returns OK when the Dock exists.
    /// </summary>
    [Fact]
    public async Task GetByName_ReturnsDock_WhenNameExists()
    {
        var client = _factory.CreateClient();

        var dto = new DockDTO("D00001", "Initial Dock", "SomeLocation", 100.0m, 20.0m,
            10.0m, new List<string> { "VT12345" });
        await client.PostAsJsonAsync("/api/Dock", dto);

        var resp = await client.GetAsync("/api/Dock/name/Initial%20Dock");
        Assert.Equal(HttpStatusCode.OK, resp.StatusCode);
    }

    /// <summary>
    /// Test that updating a Dock changes its fields but keeps the same DockId.
    /// </summary>
    [Fact]
    public async Task UpdateDock_ChangesFields_ButKeepsId()
    {
        var client = _factory.CreateClient();

        var vesselType = new VesselTypeDTO("VT12345", "desc", 1000, 10, 10, 10);
        await client.PostAsJsonAsync("/api/VesselType/Create_VesselType", vesselType);
        
        var dto = new DockDTO("D00003", "Old Dock", "Loc", 100, 20, 10, new List<string> { "VT12345" });
        await client.PostAsJsonAsync("/api/Dock", dto);

        var updated = new DockDTO("D00003", "New Dock", "Loc", 120, 25, 11, new List<string> { "VT12345" });
        var resp = await client.PutAsJsonAsync("/api/Dock/update/D00003", updated);

        Assert.Equal(HttpStatusCode.OK, resp.StatusCode);

        var updatedDock = await resp.Content.ReadFromJsonAsync<DockDTO>();

        if (updatedDock == null)
        {
            throw new Exception("Updated Dock not found");
        }
        
        Assert.Equal("New Dock", updatedDock.DockName);
        Assert.Equal("D00003", updatedDock.DockId);
    }
    

    /// <summary>
    /// Test that getting a non-existent Dock by DockId returns 404 Not Found.
    /// </summary>
    [Fact]
    public async Task GetByDockId_ReturnsNotFound_ForMissing()
    {
        var client = _factory.CreateClient();

        var resp = await client.GetAsync("/api/Dock/dockId/nonexistentid");
        Assert.Equal(HttpStatusCode.NotFound, resp.StatusCode);
    }
    
    /// <summary>
    /// Test that getting a non-existent Dock by name returns 404 Not Found.
    /// </summary>
    [Fact]
    public async Task GetByDockName_ReturnsNotFound_ForMissing()
    {
        var client = _factory.CreateClient();

        var resp = await client.GetAsync("/api/Dock/name/nonexistentid");
        Assert.Equal(HttpStatusCode.NotFound, resp.StatusCode);
    }
    
    /// <summary>
    /// Test that getting a non-existent Dock by location returns 404 Not Found.
    /// </summary>
    [Fact]
    public async Task GetByLocation_ReturnsNotFound_ForMissing()
    {
        var client = _factory.CreateClient();

        var resp = await client.GetAsync("/api/Dock/location/nonexistentid");
        Assert.Equal(HttpStatusCode.NotFound, resp.StatusCode);
    }
}