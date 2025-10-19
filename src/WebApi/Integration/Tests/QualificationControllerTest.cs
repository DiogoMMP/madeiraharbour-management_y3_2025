namespace IntegrationTests.Tests;

using DataModel.DTO;
using JetBrains.Annotations;
using System.Linq;
using System.Net;
using System.Net.Http.Json;
using DataModel.Repository;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Xunit;

/// <summary>
/// Integration tests for the <see cref="Api.routes.QualificationController"/>.
/// These tests run the full ASP.NET pipeline using <see cref="WebApplicationFactory{Program}"/>
/// with an in-memory <see cref="DatabaseContext"/> so repository and service code execute
/// against a real EF Core DbContext (in-memory provider).
/// 
/// Test structure:
/// - The nested <see cref="CustomFactory"/> configures DI so the app uses an InMemory DB.
/// - Each test creates an <see cref="HttpClient"/> from the factory and exercises controller endpoints
///   (POST, GET, PUT) asserting on HTTP status codes and returned DTO payloads.
/// </summary>
[TestSubject(typeof(Api.routes.QualificationController))]
public class QualificationControllerTest : IClassFixture<QualificationControllerTest.CustomFactory>
{
    private readonly CustomFactory _factory;

    public QualificationControllerTest(CustomFactory factory)
    {
        _factory = factory;
    }

    /// <summary>
    /// Custom WebApplicationFactory that replaces the real database configuration with an
    /// EF Core InMemory database (unique per test run). It also registers the base DbContext
    /// type to resolve to <see cref="DatabaseContext"/> so existing repository constructors
    /// that depend on <c>DbContext</c> are satisfied.
    /// </summary>
    public class CustomFactory : WebApplicationFactory<Program>
    {
        private readonly string _dbName = Guid.NewGuid().ToString();

        protected override void ConfigureWebHost(IWebHostBuilder builder)
        {
            builder.ConfigureServices(services =>
            {
                // Remove existing DatabaseContext and DbContext registrations
                var dbDesc = services.SingleOrDefault(d => d.ServiceType == typeof(DatabaseContext));
                if (dbDesc != null) services.Remove(dbDesc);

                var ctxDesc = services.SingleOrDefault(d => d.ServiceType == typeof(DbContext));
                if (ctxDesc != null) services.Remove(ctxDesc);

                // Add DatabaseContext configured to use InMemory with a unique name
                services.AddDbContext<DatabaseContext>(options =>
                {
                    options.UseInMemoryDatabase(_dbName);
                });

                // Ensure DbContext (base type) resolves to DatabaseContext for existing repositories
                services.AddScoped<DbContext>(sp => sp.GetRequiredService<DatabaseContext>());

                // Build the service provider to create the DB and seed if necessary
                var sp = services.BuildServiceProvider();
                using (var scope = sp.CreateScope())
                {
                    var scopedServices = scope.ServiceProvider;
                    var db = scopedServices.GetRequiredService<DatabaseContext>();
                    db.Database.EnsureCreated();
                }
            });
        }
    }

    /// <summary>
    /// Full create -> read -> update workflow test.
    /// Steps:
    /// 1. POST a new qualification (expects 201 Created).
    /// 2. Follow the Location header to GET the created resource (expects 200 OK and matching payload).
    /// 3. GET by name (expects 200 OK and same resource).
    /// 4. GET all qualifications (expects result contains the created resource).
    /// 5. PUT to update the qualification (change id and name) and assert OK and updated payload.
    /// 6. Verify the old business id no longer returns a resource (404) and the new id does (200).
    /// 
    /// This test verifies controller routing, DTO mapping via the service layer, and persistence
    /// through the repository against an in-memory EF Core store.
    /// </summary>
    [Fact]
    public async Task Create_GetByQualificationId_GetByName_GetAll_Update_Workflow()
    {
        // Arrange
        var client = _factory.CreateClient();

        var dto = new QualificationDto("Q001", "Initial Name");

        // Act - Create
        var createResp = await client.PostAsJsonAsync("/api/Qualification", dto);

        // Assert - Created
        Assert.Equal(HttpStatusCode.Created, createResp.StatusCode);

        // Location should contain the qualificationId route
        string location = createResp.Headers.Location?.ToString() ?? throw new InvalidOperationException("Location header missing from Create response");
        Assert.False(string.IsNullOrWhiteSpace(location));

        // Act - Get by qualificationId using the location
        var getByIdResp = await client.GetAsync(location);
        Assert.Equal(HttpStatusCode.OK, getByIdResp.StatusCode);

        QualificationDto created = await getByIdResp.Content.ReadFromJsonAsync<QualificationDto>() ?? throw new InvalidOperationException("Create response body was null");
        Assert.Equal(dto.QualificationId, created.QualificationId);
        Assert.Equal(dto.QualificationName, created.QualificationName);

        // Act - Get by name
        var getByNameResp = await client.GetAsync($"/api/Qualification/name/{Uri.EscapeDataString(dto.QualificationName)}");
        Assert.Equal(HttpStatusCode.OK, getByNameResp.StatusCode);
        QualificationDto gotByName = await getByNameResp.Content.ReadFromJsonAsync<QualificationDto>() ?? throw new InvalidOperationException("GetByName response body was null");
        Assert.Equal(dto.QualificationId, gotByName.QualificationId);

        // Act - Get all
        var getAllResp = await client.GetAsync("/api/Qualification");
        Assert.Equal(HttpStatusCode.OK, getAllResp.StatusCode);
        IEnumerable<QualificationDto> all = await getAllResp.Content.ReadFromJsonAsync<IEnumerable<QualificationDto>>() ?? Enumerable.Empty<QualificationDto>();
        Assert.Contains(all, q => q.QualificationId == dto.QualificationId && q.QualificationName == dto.QualificationName);

        // Act - Update (change name and id)
        var updatedDto = new QualificationDto("Q002", "Updated Name");
        var updateResp = await client.PutAsJsonAsync($"/api/Qualification/update/{dto.QualificationId}", updatedDto);
        Assert.Equal(HttpStatusCode.OK, updateResp.StatusCode);

        QualificationDto updated = await updateResp.Content.ReadFromJsonAsync<QualificationDto>() ?? throw new InvalidOperationException("Update response body was null");
        Assert.Equal(updatedDto.QualificationId, updated.QualificationId);
        Assert.Equal(updatedDto.QualificationName, updated.QualificationName);

        // Verify old id no longer exists
        var oldIdResp = await client.GetAsync($"/api/Qualification/qualificationId/{Uri.EscapeDataString(dto.QualificationId)}");
        Assert.Equal(HttpStatusCode.NotFound, oldIdResp.StatusCode);

        // Verify new id exists
        var newIdResp = await client.GetAsync($"/api/Qualification/qualificationId/{Uri.EscapeDataString(updatedDto.QualificationId)}");
        Assert.Equal(HttpStatusCode.OK, newIdResp.StatusCode);

    }

    /// <summary>
    /// Verify that requesting a qualification by a non-existent business id returns 404 Not Found.
    /// This uses an id that the domain accepts (alphanumeric) so validation doesn't return 400/500;
    /// the expected result is a NotFound response from the controller.
    [Fact]
    public async Task GetByQualificationId_ReturnsNotFound_ForMissing()
    {
        var client = _factory.CreateClient();

        var resp = await client.GetAsync("/api/Qualification/qualificationId/nonexistentid");
        Assert.Equal(HttpStatusCode.NotFound, resp.StatusCode);
    }
}