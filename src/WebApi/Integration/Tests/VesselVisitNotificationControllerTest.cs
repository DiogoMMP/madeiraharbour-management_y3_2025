using JetBrains.Annotations;

namespace IntegrationTests.Tests;

using Helpers;
using DataModel.DTO;
using System.Net;
using System.Net.Http.Json;
using Xunit;
using System;

/// <summary>
/// Integration tests for the <see cref="Api.routes.VesselVisitNotificationController"/>.
/// These tests run the full ASP.NET pipeline using <see cref="WebApplicationFactory{Program}"/>
/// with an in-memory <see cref="DatabaseContext"/> so repository and service code execute
/// against a real EF Core DbContext (in-memory provider).
/// <para/>
/// Test structure:
/// - The nested <see cref="CustomFactory"/> configures DI so the app uses an InMemory DB.
/// - Each test creates an <see cref="HttpClient"/> from the factory and exercises controller endpoints
///   (POST, GET, PUT) asserting on HTTP status codes and returned DTO payloads.
/// </summary>
[TestSubject(typeof(Api.routes.VesselVisitNotificationController))]
public class VesselVisitNotificationControllerTest : IClassFixture<CustomFactory>
{
    /// <summary>
    /// The factory for creating the test server and client.
    /// </summary>
    private readonly CustomFactory _factory;

    /// <summary>
    /// Constructor for the test class.
    /// </summary>  
    public VesselVisitNotificationControllerTest(CustomFactory factory)
    {
        _factory = factory;
    }

    /// <summary>
    /// Test that getting all Vessel Visit Notifications returns OK status.
    /// </summary>
    [Fact]
    public async Task GetAll_ReturnsOk()
    {
        var client = _factory.CreateClient();

        var resp = await client.GetAsync("/api/VesselVisitNotification");
        Assert.Equal(HttpStatusCode.OK, resp.StatusCode);
    }

    /// <summary>
    /// Test that registering a Vessel Visit Notification returns BadRequest when invalid input provided.
    /// </summary>
    [Fact]
    public async Task Register_ReturnsBadRequest_WhenInvalid()
    {
        var client = _factory.CreateClient();

        // Invalid DTO: missing Vessel IMO -> service should return failure and controller BadRequest
        var dto = new VesselVisitNotificationDTO
        {
            VesselIMO = "",
            PortAuthorityOfficerId = string.Empty,
            ShippingAgentRepresentativeId = string.Empty
        };

        var resp = await client.PostAsJsonAsync("/api/VesselVisitNotification", dto);
        Assert.Equal(HttpStatusCode.BadRequest, resp.StatusCode);
    }

    /// <summary>
    /// Test that getting a Vessel Visit Notification by VVN id returns NotFound when missing.
    /// </summary>
    [Fact]
    public async Task GetByVvnId_ReturnsNotFound_ForMissing()
    {
        var client = _factory.CreateClient();

        var resp = await client.GetAsync("/api/VesselVisitNotification/2025-APRAM-999999");
        Assert.Equal(HttpStatusCode.NotFound, resp.StatusCode);
    }

    /// <summary>
    /// Test that getting Vessel Visit Notifications by vessel IMO returns NotFound when missing.
    /// </summary>
    [Fact]
    public async Task GetByVessel_ReturnsNotFound_ForMissing()
    {
        var client = _factory.CreateClient();

        var resp = await client.GetAsync("/api/VesselVisitNotification/vessel/0000000");
        Assert.Equal(HttpStatusCode.NotFound, resp.StatusCode);
    }

    /// <summary>
    /// Test that getting Vessel Visit Notifications by representative id returns NotFound when missing.
    /// </summary>  
    [Fact]
    public async Task GetByRepresentative_ReturnsNotFound_ForMissing()
    {
        var client = _factory.CreateClient();

        // Use a valid GUID in canonical 'D' format to satisfy input validation, but one that doesn't exist
        var unknownRepId = "3217dec2-c766-4100-be20-f4d999e60b70";
        var resp = await client.GetAsync($"/api/VesselVisitNotification/representative/{unknownRepId}");
        Assert.Equal(HttpStatusCode.NotFound, resp.StatusCode);
    }

    /// <summary>
    /// Test that getting Vessel Visit Notifications by status returns NotFound when missing.
    /// </summary>
    [Fact]
    public async Task GetByStatus_ReturnsNotFound_ForMissing()
    {
        var client = _factory.CreateClient();

        var resp = await client.GetAsync("/api/VesselVisitNotification/status/Approved");
        Assert.Equal(HttpStatusCode.NotFound, resp.StatusCode);
    }

    /// <summary>
    /// Test that getting Vessel Visit Notifications by submission date range returns NotFound when none exist.
    /// </summary>
    [Fact]
    public async Task GetBySubmissionDateRange_ReturnsNotFound_ForEmpty()
    {
        var client = _factory.CreateClient();

        var start = DateTime.Today.ToString("o");
        var end = DateTime.Today.AddDays(1).ToString("o");
        var resp = await client.GetAsync($"/api/VesselVisitNotification/submissionDateRange?start={Uri.EscapeDataString(start)}&end={Uri.EscapeDataString(end)}");
        Assert.Equal(HttpStatusCode.NotFound, resp.StatusCode);
    }

    /// <summary>
    /// Test that approving a Vessel Visit Notification returns BadRequest when VVN is missing.
    /// </summary>  
    [Fact]
    public async Task Approve_ReturnsBadRequest_WhenVvnMissing()
    {
        var client = _factory.CreateClient();

        // Set cookie expected by controller to identify officer
        client.DefaultRequestHeaders.Add("Cookie", "user-id=3217dec2-c766-4100-be20-f4d999e60b70");

        var dto = new VesselVisitNotificationDTO();
        var resp = await client.PutAsJsonAsync($"/api/VesselVisitNotification/approve/2025-APRAM-999999/D00001/PAO1", dto);
        Assert.Equal(HttpStatusCode.BadRequest, resp.StatusCode);
    }

    /// <summary>
    /// Test that rejecting a Vessel Visit Notification returns NotFound when VVN is missing.
    /// </summary>
    [Fact]
    public async Task Reject_ReturnsNotFound_WhenVvnMissing()
    {
        var client = _factory.CreateClient();

        // Set cookie expected by controller to identify officer
        client.DefaultRequestHeaders.Add("Cookie", "user-id=3217dec2-c766-4100-be20-f4d999e60b70");

        var dto = new VesselVisitNotificationDTO();
        var resp = await client.PutAsJsonAsync($"/api/VesselVisitNotification/reject/2025-APRAM-999999/PAO1/SomeReason", dto);
        Assert.Equal(HttpStatusCode.NotFound, resp.StatusCode);
    }

    /// <summary>
    /// Test that updating a Vessel Visit Notification returns BadRequest when VVN is missing.
    /// </summary>
    [Fact]
    public async Task Update_ReturnsBadRequest_ForMissingVvn()
    {
        var client = _factory.CreateClient();

        var dto = new VesselVisitNotificationDTO();
        var resp = await client.PutAsJsonAsync($"/api/VesselVisitNotification/update/2025-APRAM-999999", dto);
        Assert.Equal(HttpStatusCode.BadRequest, resp.StatusCode);
    }
}