// filepath: src/Application.Tests/Services/AccessLogServiceTests.cs
using System.Threading.Tasks;
using Xunit;
using DataModel.Repository;
using DataModel.Model;
using Microsoft.EntityFrameworkCore;
using Application.Services;
using System.Collections.Generic;

namespace Application.Tests.Services
{
    public class AccessLogServiceTests
    {
        private static DatabaseContext NewInMemoryDb(string name) => new DatabaseContext(
            new DbContextOptionsBuilder<DatabaseContext>().UseInMemoryDatabase(databaseName: name).Options
        );

        [Fact]
        public async Task GetPagedAsync_ReturnsOrderedAndCount()
        {
            using var db = NewInMemoryDb("AccessLogServiceTestsDb");
            db.AccessLogs.AddRange(new List<AccessLogModel>
            {
                new AccessLogModel { Timestamp = System.DateTime.UtcNow.AddMinutes(-10), UserName = "A", Path = "/a", Method = "GET", StatusCode = 200 },
                new AccessLogModel { Timestamp = System.DateTime.UtcNow.AddMinutes(-5), UserName = "B", Path = "/b", Method = "POST", StatusCode = 201 },
                new AccessLogModel { Timestamp = System.DateTime.UtcNow.AddMinutes(-1), UserName = "C", Path = "/c", Method = "GET", StatusCode = 404 }
            });
            await db.SaveChangesAsync();

            var repo = new AccessLogRepository(db);
            var svc = new AccessLogService(repo);
            var page = await svc.GetPagedAsync(1, 2);
            Assert.Equal(2, page.Count);
            Assert.True(page[0].Timestamp >= page[1].Timestamp);

            var count = await svc.CountAsync();
            Assert.Equal(3, count);
        }
    }
}
