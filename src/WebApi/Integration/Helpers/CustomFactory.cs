using DataModel.Repository;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;

namespace IntegrationTests.Helpers;

public class CustomFactory : WebApplicationFactory<Program>
{
    /// <summary>
    /// Unique database name for InMemory database instance
    /// </summary>
    private readonly string _dbName = Guid.NewGuid().ToString();

    /// <summary>
    /// Configures the web host to use InMemory database for testing
    /// </summary>
    /// <param name="builder">
    /// The IWebHostBuilder to configure
    /// </param>
    protected override void ConfigureWebHost(IWebHostBuilder builder)
    {
        // Force the same environment as in your IDE
        builder.UseEnvironment("Development");

        builder.ConfigureServices(services =>
        {
            // Remove existing DatabaseContext and DbContext registrations
            var dbDesc = services.SingleOrDefault(d => d.ServiceType == typeof(DatabaseContext));
            if (dbDesc != null) services.Remove(dbDesc);

            var ctxDesc = services.SingleOrDefault(d => d.ServiceType == typeof(DbContext));
            if (ctxDesc != null) services.Remove(ctxDesc);

            // Add in-memory database
            services.AddDbContext<DatabaseContext>(options =>
            {
                options.UseInMemoryDatabase(_dbName);
            });

            // Ensure DbContext base type resolves to DatabaseContext
            services.AddScoped<DbContext>(sp => sp.GetRequiredService<DatabaseContext>());

            // Create the database
            var sp = services.BuildServiceProvider();
            using (var scope = sp.CreateScope())
            {
                var db = scope.ServiceProvider.GetRequiredService<DatabaseContext>();
                db.Database.EnsureCreated();
            }
        });
    }

    protected override void ConfigureClient(HttpClient client)
    {
        // Prevent HTTPS redirection issues
        client.BaseAddress = new Uri("http://localhost");
        base.ConfigureClient(client);
    }
}
