using DataModel.DTO;
using IntegrationTests.Helpers;

namespace IntegrationTests.Tests;

using JetBrains.Annotations;
using System;
using System.Net;
using System.Net.Http.Json;
using System.Collections.Generic;
using Xunit;

/// <summary>
/// Integration tests for the <see cref="Api.routes.VesselTypeController"/>.
/// These tests run the full ASP.NET pipeline using an in-memory test server so repository and service
/// code execute against a real EF Core DbContext (in-memory provider).
/// <para/>
/// Test structure:
/// - The nested <see cref="CustomFactory"/> configures DI so the app uses an InMemory DB.
/// - Each test creates an <see cref="HttpClient"/> from the factory and exercises controller endpoints
///   (POST, GET, PUT) asserting on HTTP status codes and returned DTO payloads.
/// </summary>
[TestSubject(typeof(Api.routes.VesselTypeController))]
public class VesselTypeControllerTest : IClassFixture<CustomFactory>
{
    
    /// <summary>
    /// The factory for creating the test server and client.
    /// </summary>
    private readonly CustomFactory _factory;

    /// <summary>
    /// Constructor for the test class.
    /// </summary>
    public VesselTypeControllerTest(CustomFactory factory)
    {
        _factory = factory;
    }

    /// <summary>
    /// Test that creating a VesselType returns Created status.
    /// </summary>
    [Fact]
    public async Task CreateVesselType_ReturnsCreated()
    {
        var client = _factory.CreateClient();

        // Use a valid vessel type name: no digits and at least two words
        var vesselType = new VesselTypeDTO("Bulk Carrier", "desc", 1000, 10, 10, 10);

        // Act
        var resp = await client.PostAsJsonAsync("/api/VesselType/Create_VesselType", vesselType);

        // Assert
        Assert.Equal(HttpStatusCode.Created, resp.StatusCode);
    }

    /// <summary>
    /// Test that getting a VesselType by name returns OK when the VesselType exists.
    /// </summary>
    [Fact]
    public async Task GetByVesselTypeName_ReturnsOk_WhenExists()
    {
        var client = _factory.CreateClient();

        var vesselType = new VesselTypeDTO("General Cargo", "desc", 8, 2, 2, 2);
        await client.PostAsJsonAsync("/api/VesselType/Create_VesselType", vesselType);

        var resp = await client.GetAsync($"/api/VesselType/Get_VesselType_With_Name/{Uri.EscapeDataString(vesselType.VesselTypeName)}");

        Assert.Equal(HttpStatusCode.OK, resp.StatusCode);
        var result = await resp.Content.ReadFromJsonAsync<VesselTypeDTO>();
        if (result == null) throw new Exception("VesselType not found");
        Assert.Equal(vesselType.VesselTypeName, result.VesselTypeName);
    }

    /// <summary>
    /// Test that getting a VesselType by description returns OK when it exists.
    /// </summary>
    [Fact]
    public async Task GetByDescription_ReturnsOk_WhenDescriptionExists()
    {
        var client = _factory.CreateClient();

        var vesselType = new VesselTypeDTO("Oil Tanker", "unique-desc-xyz", 27, 3, 3, 3);
        await client.PostAsJsonAsync("/api/VesselType/Create_VesselType", vesselType);

        var resp = await client.GetAsync($"/api/VesselType/VesselType_With_Description/{Uri.EscapeDataString(vesselType.Description)}");
        Assert.Equal(HttpStatusCode.OK, resp.StatusCode);
    }

    /// <summary>
    /// Test that updating a VesselType returns OK and true when successful.
    /// </summary>
    [Fact]
    public async Task UpdateVesselType_ReturnsOk_WhenUpdated()
    {
        var client = _factory.CreateClient();

        var vesselType = new VesselTypeDTO("Chemical Tanker", "desc", 8, 2, 2, 2);
        await client.PostAsJsonAsync("/api/VesselType/Create_VesselType", vesselType);

        var updated = new VesselTypeDTO("Chemical Tanker", "new-desc", 8, 2, 2, 2);
        var resp = await client.PutAsJsonAsync($"/api/VesselType/Update_VesselType/{Uri.EscapeDataString(vesselType.VesselTypeName)}", updated);

        Assert.Equal(HttpStatusCode.OK, resp.StatusCode);
        var updatedDto = await resp.Content.ReadFromJsonAsync<VesselTypeDTO>();
        if (updatedDto == null) throw new Exception("Updated VesselType not found");
        Assert.Equal(updated.VesselTypeName, updatedDto.VesselTypeName);
        Assert.Equal(updated.Description, updatedDto.Description);
    }

    /// <summary>
    /// Test that GetAll returns a list and OK status.
    /// </summary>
    [Fact]
    public async Task GetAll_ReturnsOk()
    {
        var client = _factory.CreateClient();

        var vt1 = new VesselTypeDTO("Reefer Vessel", "d1", 1, 1, 1, 1);
        var vt2 = new VesselTypeDTO("Container Ship", "d2", 1, 1, 1, 1);
        await client.PostAsJsonAsync("/api/VesselType/Create_VesselType", vt1);
        await client.PostAsJsonAsync("/api/VesselType/Create_VesselType", vt2);

        var resp = await client.GetAsync("/api/VesselType");
        Assert.Equal(HttpStatusCode.OK, resp.StatusCode);

        var list = await resp.Content.ReadFromJsonAsync<List<VesselTypeDTO>>();
        Assert.NotNull(list);
        Assert.True(list.Count >= 2);
    }

    /// <summary>
    /// Test that getting a non-existent VesselType by name returns 404 Not Found.
    /// </summary>
    [Fact]
    public async Task GetByVesselTypeName_ReturnsNotFound_ForMissing()
    {
        var client = _factory.CreateClient();

        var resp = await client.GetAsync("/api/VesselType/Get_VesselType_to_Update/nonexistentid");
        Assert.Equal(HttpStatusCode.NotFound, resp.StatusCode);
    }

    /// <summary>
    /// Test that getting a non-existent VesselType by description returns 404 Not Found.
    /// </summary>
    [Fact]
    public async Task GetByDescription_ReturnsNotFound_ForMissing()
    {
        var client = _factory.CreateClient();

        var resp = await client.GetAsync("/api/VesselType/VesselType_With_Description/nonexistentdesc");
        Assert.Equal(HttpStatusCode.NotFound, resp.StatusCode);
    }
}