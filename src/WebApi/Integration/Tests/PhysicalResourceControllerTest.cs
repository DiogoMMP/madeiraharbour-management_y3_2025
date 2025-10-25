using IntegrationTests.Helpers;
using DataModel.DTO;
using System.Net;
using System.Net.Http.Json;
using Xunit;

namespace IntegrationTests.Tests
{
    public class PhysicalResourceControllerTest : IClassFixture<CustomFactory>
    {
        private readonly CustomFactory _factory;

        public PhysicalResourceControllerTest(CustomFactory factory)
        {
            _factory = factory;
        }

        [Fact]
        public async Task Update_ShouldChange_UpdatedAt()
        {
            var client = _factory.CreateClient();

            // Create a resource
            var createDto = new PhysicalResourceCreateDto
            {
                PhysicalResourceId = "PR-TEST-001",
                Description = "Initial desc",
                PhysicalResourceType = "Other"
            };

            var createResp = await client.PostAsJsonAsync("/api/PhysicalResource", createDto);
            if (createResp.StatusCode != System.Net.HttpStatusCode.Created)
            {
                var body = await createResp.Content.ReadAsStringAsync();
                // Fail with the response body for diagnostics
                Assert.Fail($"Expected Created but got {createResp.StatusCode}. Response body: {body}");
            }
            Assert.Equal(System.Net.HttpStatusCode.Created, createResp.StatusCode);

            // Get created resource
            var getResp = await client.GetAsync("/api/PhysicalResource/PR-TEST-001");
            Assert.Equal(HttpStatusCode.OK, getResp.StatusCode);
            var created = await getResp.Content.ReadFromJsonAsync<PhysicalResourceDto>();
            Assert.NotNull(created);

            var createdUpdatedAt = created!.UpdatedAt;
            var createdCreatedAt = created.CreatedAt;

            // Wait to ensure timestamp difference
            await Task.Delay(1100);

            // Update resource
            var updateDto = new PhysicalResourceUpdateDto
            {
                Description = "Updated desc"
            };

            var updateResp = await client.PutAsJsonAsync($"/api/PhysicalResource/update/PR-TEST-001", updateDto);
            Assert.Equal(HttpStatusCode.OK, updateResp.StatusCode);

            var getResp2 = await client.GetAsync("/api/PhysicalResource/PR-TEST-001");
            Assert.Equal(HttpStatusCode.OK, getResp2.StatusCode);
            var updated = await getResp2.Content.ReadFromJsonAsync<PhysicalResourceDto>();
            Assert.NotNull(updated);

            Assert.Equal("Updated desc", updated!.Description);
            Assert.True(updated.UpdatedAt > createdUpdatedAt, $"UpdatedAt was not updated: before={createdUpdatedAt} after={updated.UpdatedAt}");
            Assert.Equal(createdCreatedAt, updated.CreatedAt);
        }
        
        [Fact]
        public async Task CreateResource_WithQualificationName_Succeeds()
        {
            var client = _factory.CreateClient();

            // Create a qualification with a multi-word name that contains 'Driver'
            var qualDto = new QualificationDto("QDRIVER2", "Truck Driver");
            var qualCreate = await client.PostAsJsonAsync("/api/Qualification", qualDto);
            Assert.Equal(System.Net.HttpStatusCode.Created, qualCreate.StatusCode);

            // Now create a physical resource that references the qualification by a single token 'Driver'
            var createDto = new PhysicalResourceCreateDto
            {
                PhysicalResourceId = "PR-QUAL-002",
                Description = "Resource with qualification by name token",
                PhysicalResourceType = "Other",
                OperationalCapacity = new OperationalCapacityDto { CapacityKind = "Generic", GenericValue = 1 },
                QualificationsNames = new List<string> { "Driver" }
            };

            var createResp = await client.PostAsJsonAsync("/api/PhysicalResource", createDto);
            if (createResp.StatusCode != System.Net.HttpStatusCode.Created)
            {
                var body = await createResp.Content.ReadAsStringAsync();
                Assert.True(false, $"Expected Created but got {createResp.StatusCode}. Response body: {body}");
            }
            Assert.Equal(HttpStatusCode.Created, createResp.StatusCode);

            // Fetch and assert qualification association by id
            var getResp = await client.GetAsync("/api/PhysicalResource/PR-QUAL-002");
            Assert.Equal(HttpStatusCode.OK, getResp.StatusCode);

            var created = await getResp.Content.ReadFromJsonAsync<PhysicalResourceDto>();
            Assert.NotNull(created);
            // Qualifications are returned as NAMES in GET responses
            Assert.Contains("Truck Driver", created!.Qualifications ?? new List<string>());
        }
    } 
}
