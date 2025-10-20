using DataModel.Repository;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;

namespace IntegrationTests.Helpers;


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