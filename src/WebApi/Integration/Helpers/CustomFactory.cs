using Api.Security;
using DataModel.Repository;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;
using Microsoft.AspNetCore.TestHost;
using System.Security.Claims;
using System.Text.Encodings.Web;
using Api;

namespace IntegrationTests.Helpers;

public class CustomFactory : WebApplicationFactory<WebApiEntryPoint>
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
        // Use a dedicated testing environment so middleware that enforces Development-only
        // checks (like IP restrictions) can be disabled during automated integration tests.
        builder.UseEnvironment("Testing");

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

        // Override authentication to always authenticate as Admin during tests
        builder.ConfigureTestServices(services =>
        {
            // Remove existing authentication scheme registrations so we don't duplicate CookieUser
            var authSchemeDescriptors = services
                .Where(d => d.ServiceType == typeof(IConfigureOptions<AuthenticationOptions>))
                .ToList();
            foreach (var desc in authSchemeDescriptors)
            {
                services.Remove(desc);
            }

            services.AddAuthentication(options =>
            {
                options.DefaultAuthenticateScheme = CookieUserAuthenticationHandler.SchemeName;
                options.DefaultChallengeScheme = CookieUserAuthenticationHandler.SchemeName;
                options.DefaultScheme = CookieUserAuthenticationHandler.SchemeName;
            })
            .AddScheme<AuthenticationSchemeOptions, TestAuthHandler>(CookieUserAuthenticationHandler.SchemeName, _ => { });

            services.AddAuthorization(options =>
            {
                options.DefaultPolicy = new AuthorizationPolicyBuilder(CookieUserAuthenticationHandler.SchemeName)
                    .RequireAuthenticatedUser()
                    .Build();
            });
        });
    }

    protected override void ConfigureClient(HttpClient client)
    {
        // Prevent HTTPS redirection issues
        client.BaseAddress = new Uri("http://localhost");
        base.ConfigureClient(client);
    }
}

public class TestAuthHandler : AuthenticationHandler<AuthenticationSchemeOptions>
{
    public TestAuthHandler(IOptionsMonitor<AuthenticationSchemeOptions> options, ILoggerFactory logger, UrlEncoder encoder)
        : base(options, logger, encoder) { }

    protected override Task<AuthenticateResult> HandleAuthenticateAsync()
    {
        var claims = new[]
        {
            new Claim(ClaimTypes.NameIdentifier, "test-admin"),
            new Claim(ClaimTypes.Name, "Test Admin"),
            new Claim(ClaimTypes.Role, "Admin")
        };
        var identity = new ClaimsIdentity(claims, Scheme.Name);
        var principal = new ClaimsPrincipal(identity);
        var ticket = new AuthenticationTicket(principal, Scheme.Name);
        return Task.FromResult(AuthenticateResult.Success(ticket));
    }
}
