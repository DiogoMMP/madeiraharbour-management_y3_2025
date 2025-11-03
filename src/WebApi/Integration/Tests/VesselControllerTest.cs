using JetBrains.Annotations;

namespace IntegrationTests.Tests;

using Helpers;
using DataModel.DTO;
using DataModel.Model;
using DataModel.Repository;
using Microsoft.Extensions.DependencyInjection;
using System.Linq;
using System.Net;
using System.Net.Http.Json;
using Xunit;
using System.Collections.Generic;
using System;

/// <summary>
/// Integration tests for the VesselController.
/// </summary>
[TestSubject(typeof(Api.routes.VesselController))]
public class VesselControllerTest : IClassFixture<CustomFactory>
{
    /// <summary>
    /// Factory for creating test server and client.
    /// </summary>
    private readonly CustomFactory _factory;

    /// <summary>
    /// Initializes a new instance of the VesselControllerTest class.
    /// </summary>
    public VesselControllerTest(CustomFactory factory)
    {
        _factory = factory;
    }

    /// <summary>
    /// Ensures that a ShippingAgent with the specified ID exists in the database.
    /// If it does not exist, it creates a new ShippingAgent with the provided ID and name.
    /// </summary>
    private void EnsureShippingAgentExists(string shippingAgentId = "SA001", string name = "Test Agent")
    {
        using var scope = _factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<DatabaseContext>();
        if (!db.ShippingAgents.Any(sa => sa.ShippingAgentId == shippingAgentId))
        {
            db.ShippingAgents.Add(new ShippingAgentModel { ShippingAgentId = shippingAgentId, Name = name });
            db.SaveChanges();
        }
    }

    /// <summary>
    /// Tests the creation of a new vessel.
    /// Verifies that the response status code is Created (201).
    /// </summary>
    [Fact]
    public async Task CreateVessel_ReturnsCreated()
    {
        var client = _factory.CreateClient();

        // create dependencies: VesselType, Dock
        var vesselType = new VesselTypeDTO("General Cargo", "desc", 10, 1, 1, 1);
        await client.PostAsJsonAsync("/api/VesselType/Create_VesselType", vesselType);

        var dock = new DockDTO("D10000", "Dock10000", "Loc", 100, 10, 5, new List<string> { "General Cargo" });
        await client.PostAsJsonAsync("/api/Dock", dock);
        
        // ensure shipping agent exists for test (uses default valid name)
        EnsureShippingAgentExists("SA001");
        
        var vessel = new VesselDto("7654329", "Test Vessel", 100, "General Cargo", "D10000", "SA001");

        var resp = await client.PostAsJsonAsync("/api/Vessel/Create_Vessel", vessel);
        Assert.Equal(HttpStatusCode.Created, resp.StatusCode);
    }

    /// <summary>
    /// Tests retrieving a vessel by its IMO number.
    /// Verifies that the response status code is OK (200) and the returned vessel matches the created vessel.
    /// </summary>
    [Fact]
    public async Task GetVesselByImo_ReturnsOk_WhenExists()
    {
        var client = _factory.CreateClient();

        // ensure a vessel exists (create dependencies then vessel)
        var vt = new VesselTypeDTO("Bulk Carrier", "desc", 1000, 10, 10, 10);
        await client.PostAsJsonAsync("/api/VesselType/Create_VesselType", vt);
        var dock = new DockDTO("D20000", "Dock20000", "Loc", 100, 10, 5, new List<string> { "Bulk Carrier" });
        await client.PostAsJsonAsync("/api/Dock", dock);

        var vessel = new VesselDto("8888886", "Imo Test", 200, "Bulk Carrier", "D20000", "SA001");
        // ensure shipping agent exists for this test (uses default valid name)
        EnsureShippingAgentExists("SA001");
        var createResp = await client.PostAsJsonAsync("/api/Vessel/Create_Vessel", vessel);
        Assert.Equal(HttpStatusCode.Created, createResp.StatusCode);

        var resp = await client.GetAsync($"/api/Vessel/{vessel.IMO}");
        Assert.Equal(HttpStatusCode.OK, resp.StatusCode);
        var dto = await resp.Content.ReadFromJsonAsync<VesselDto>();
        Assert.NotNull(dto);
        Assert.Equal(vessel.IMO, dto.IMO);
    }

    /// <summary>
    /// Tests retrieving a vessel by its name.
    /// Verifies that the response status code is OK (200) and the returned vessel matches the created vessel.
    /// </summary>
    [Fact]
    public async Task GetVesselByName_ReturnsOk_WhenExists()
    {
        var client = _factory.CreateClient();

        var vt = new VesselTypeDTO("Tanker", "desc", 1000, 10, 10, 10);
        await client.PostAsJsonAsync("/api/VesselType/Create_VesselType", vt);
        var dock = new DockDTO("D30000", "Dock30000", "Loc", 100, 10, 5, new List<string> { "Tanker" });
        await client.PostAsJsonAsync("/api/Dock", dock);

        var vessel = new VesselDto("9999993", "Name Test", 200, "Tanker", "D30000", "SA001");
        // ensure shipping agent exists for this test (uses default valid name)
        EnsureShippingAgentExists("SA001");
        var createResp = await client.PostAsJsonAsync("/api/Vessel/Create_Vessel", vessel);
        Assert.Equal(HttpStatusCode.Created, createResp.StatusCode);

        var resp = await client.GetAsync($"/api/Vessel/Get%20Vessel%20By%20Name/vesselName?vesselName={Uri.EscapeDataString(vessel.VesselName)}");
        Assert.Equal(HttpStatusCode.OK, resp.StatusCode);
        var dto = await resp.Content.ReadFromJsonAsync<VesselDto>();
        Assert.NotNull(dto);
        Assert.Equal(vessel.VesselName, dto.VesselName);
    }

    /// <summary>
    /// Tests retrieving a vessel by its operator ID.
    /// Verifies that the response status code is OK (200) when the vessel exists.
    /// </summary>
    [Fact]
    public async Task GetVesselByOp_ReturnsOk_WhenExists()
    {
        var client = _factory.CreateClient();

        var vt = new VesselTypeDTO("Roro", "desc", 1000, 10, 10, 10);
        await client.PostAsJsonAsync("/api/VesselType/Create_VesselType", vt);
        var dock = new DockDTO("D40000", "Dock40000", "Loc", 100, 10, 5, new List<string> { "Roro" });
        await client.PostAsJsonAsync("/api/Dock", dock);

        var vessel = new VesselDto("1111117", "Operator Test", 200, "Roro", "D40000", "SA001");
        // ensure shipping agent exists for this test (uses default valid name)
        EnsureShippingAgentExists("SA001");
        var createResp = await client.PostAsJsonAsync("/api/Vessel/Create_Vessel", vessel);
        Assert.Equal(HttpStatusCode.Created, createResp.StatusCode);

        var resp = await client.GetAsync($"/api/Vessel/Get%20Vessel%20By%20Operator/vesselOperatorName?vesselOperatorId={Uri.EscapeDataString(vessel.ShippingAgentId)}");
        Assert.Equal(HttpStatusCode.OK, resp.StatusCode);
    }

    /// <summary>
    /// Tests updating an existing vessel.
    /// Verifies that the response status code is OK (200) and the vessel is updated correctly.
    /// </summary>
    [Fact]
    public async Task UpdateVessel_ReturnsOk_WhenUpdated()
    {
        var client = _factory.CreateClient();

        var vt = new VesselTypeDTO("UpdateType", "desc", 1000, 10, 10, 10);
        await client.PostAsJsonAsync("/api/VesselType/Create_VesselType", vt);
        var dock = new DockDTO("D50000", "Dock50000", "Loc", 100, 10, 5, new List<string> { "UpdateType" });
        await client.PostAsJsonAsync("/api/Dock", dock);

        var vessel = new VesselDto("2222224", "Update Test", 200, "UpdateType", "D50000", "SA001");
        var createResp = await client.PostAsJsonAsync("/api/Vessel/Create_Vessel", vessel);
        Assert.Equal(HttpStatusCode.Created, createResp.StatusCode);

        var updated = new VesselDto("2222224", "Update Test New", 250, "UpdateType", "D50000", "SA001");
        var resp = await client.PutAsJsonAsync($"/api/Vessel/Update_Vessel/{vessel.IMO}", updated);
        Assert.Equal(HttpStatusCode.OK, resp.StatusCode);

        var getResp = await client.GetAsync($"/api/Vessel/{vessel.IMO}");
        var dto = await getResp.Content.ReadFromJsonAsync<VesselDto>();
        Assert.Equal("Update Test New", dto!.VesselName);
    }

    /// <summary>
    /// Tests retrieving all vessels.
    /// Verifies that the response status code is OK (200).
    /// </summary>
    [Fact]
    public async Task GetAll_ReturnsOk()
    {
        var client = _factory.CreateClient();

        // ensure at least one vessel exists so GetAll returns OK
        EnsureShippingAgentExists("SA001");
        var vt = new VesselTypeDTO("ListType", "desc", 100, 1, 1, 1);
        await client.PostAsJsonAsync("/api/VesselType/Create_VesselType", vt);
        var dock = new DockDTO("D90000", "Dock90000", "Loc", 100, 10, 5, new List<string> { "ListType" });
        await client.PostAsJsonAsync("/api/Dock", dock);
        var vessel = new VesselDto("3333331", "List Vessel", 100, "ListType", "D90000", "SA001");
        var createResp = await client.PostAsJsonAsync("/api/Vessel/Create_Vessel", vessel);
        Assert.Equal(HttpStatusCode.Created, createResp.StatusCode);

        var resp = await client.GetAsync("/api/Vessel");
        Assert.Equal(HttpStatusCode.OK, resp.StatusCode);
    }

    /// <summary>
    /// Tests retrieving vessels by their type.
    /// Verifies that the response status code is OK (200) and the returned list contains the expected vessel.
    /// </summary>
    [Fact]
    public async Task GetVesselByType_ReturnsOk_WhenExists()
    {
        var client = _factory.CreateClient();
        // Arrange: create vessel type, dock and vessel
        var vt = new VesselTypeDTO("TypeX", "desc", 100, 1, 1, 1);
        await client.PostAsJsonAsync("/api/VesselType/Create_VesselType", vt);

        var dock = new DockDTO("D80000", "Dock80000", "Loc", 100, 10, 5, new List<string> { "TypeX" });
        await client.PostAsJsonAsync("/api/Dock", dock);

        EnsureShippingAgentExists("SA001");

        // Corrected IMO check digit: for digits 444444 the check digit is 8 (sum(weights*digits)%10 == 8)
        var vessel = new VesselDto("4444448", "TypeX Vessel", 200, "TypeX", "D80000", "SA001");
        var createResp = await client.PostAsJsonAsync("/api/Vessel/Create_Vessel", vessel);
        if (!createResp.IsSuccessStatusCode)
            throw new Exception($"Create vessel failed: {createResp.StatusCode} - {await createResp.Content.ReadAsStringAsync()}");
        Assert.Equal(HttpStatusCode.Created, createResp.StatusCode);

        // Act: call Get Vessel By Type
        var resp = await client.GetAsync($"/api/Vessel/Get%20Vessel%20By%20Type/vesselTypeName?vesselTypeName={Uri.EscapeDataString(vt.VesselTypeName)}");

        // Assert
        Assert.Equal(HttpStatusCode.OK, resp.StatusCode);
        var list = await resp.Content.ReadFromJsonAsync<List<VesselDto>>();
        Assert.NotNull(list);
        Assert.Contains(list!, d => d.VesselTypeName == vt.VesselTypeName && d.IMO == vessel.IMO);
    }

}
