using Api.routes;
using Application.Services;
using Microsoft.AspNetCore.Mvc;
using Xunit;
using DataModel.Repository;
using Microsoft.EntityFrameworkCore;
using DataModel.Model;

namespace IntegrationTests.Tests
{
    public class AccessLogControllerTests
    {
        private static DatabaseContext NewInMemoryDb()
        {
            var options = new DbContextOptionsBuilder<DatabaseContext>()
                .UseInMemoryDatabase(databaseName: System.Guid.NewGuid().ToString())
                .Options;
            return new DatabaseContext(options);
        }

        [Fact]
        public async Task Get_ReturnsPagedObject()
        {
            using var db = NewInMemoryDb();
            // seed some logs
            db.AccessLogs.AddRange(new[] {
                new AccessLogModel { Timestamp = System.DateTime.UtcNow.AddMinutes(-2), UserName = "A", Path = "/a", Method = "GET", StatusCode = 200 },
                new AccessLogModel { Timestamp = System.DateTime.UtcNow.AddMinutes(-1), UserName = "B", Path = "/b", Method = "POST", StatusCode = 201 }
            });
            await db.SaveChangesAsync();

            var repo = new AccessLogRepository(db);
            var svc = new AccessLogService(repo);

            var controller = new AccessLogController(svc);
            var result = await controller.Get();
            var ok = Assert.IsType<OkObjectResult>(result.Result);
            var body = ok.Value!;
            var totalProp = body.GetType().GetProperty("Total");
            Assert.NotNull(totalProp);
            var totalVal = totalProp!.GetValue(body);
            Assert.Equal(2, Convert.ToInt32(totalVal));
         }
     }
 }
