using Microsoft.EntityFrameworkCore;
using DataModel.Repository;
using Domain.Factories;
using DataModel.Mapper;
using Domain.Repository;
using Application.Services;
using Microsoft.AspNetCore.Mvc.Formatters;
using Microsoft.AspNetCore.Authentication;
using Api.Security;
using Api.Middleware;
using System.Security.Claims;
using Microsoft.Extensions.Options;
using Microsoft.Extensions.FileProviders;
using Microsoft.AspNetCore.Authentication.Cookies;
using Microsoft.AspNetCore.HttpOverrides;
using System.Net;

// If the run script set FORCE_STAGING=1, set ASPNETCORE_ENVIRONMENT to Staging immediately so CreateBuilder uses it
if (Environment.GetEnvironmentVariable("FORCE_STAGING") == "1")
{
    Environment.SetEnvironmentVariable("ASPNETCORE_ENVIRONMENT", Environments.Staging);
    Console.WriteLine("[INFO] FORCE_STAGING detected at process start: ASPNETCORE_ENVIRONMENT set to Staging");
}

var builder = WebApplication.CreateBuilder(args);

// If the run script sets FORCE_STAGING=1, enforce Staging at runtime to avoid accidental Development runs
if (Environment.GetEnvironmentVariable("FORCE_STAGING") == "1")
{
    builder.Environment.EnvironmentName = Environments.Staging;
    Console.WriteLine("[INFO] FORCE_STAGING detected: overriding environment to Staging");
}

// Add CORS policy for local development (allows frontend and Swagger UI with credentials support)
builder.Services.AddCors(options =>
{
    options.AddPolicy("AllowLocalDev", policy =>
    {
        var origins = new[]
        {
            "http://localhost:4200",
            "https://localhost:4200",
            // Allow direct browser calls from the dev API addresses
            "http://localhost:5137",
            "https://localhost:7166",
            // Allow access via DEI VPN host IP used during development/testing
            "https://10.8.237.85:7166",
            "http://10.8.237.85:5137"
        };

        policy
            .WithOrigins(origins)
            .AllowAnyHeader()
            .AllowAnyMethod()
            .AllowCredentials();
    });

    // Permissive policy used when deploying to an isolated DEI environment / internal VM.
    // WARNING: Allowing any origin with credentials is a security risk for public-facing services.
    // If you do not need cookies/credentials across origins, prefer AllowAnyOrigin() without AllowCredentials().
    options.AddPolicy("AllowAnyOriginForDeploy", policy =>
    {
        // Use SetIsOriginAllowed to accept any origin while still permitting credentials.
        // This effectively behaves like AllowAnyOrigin + AllowCredentials but avoids the runtime exception.
        policy
            .SetIsOriginAllowed(_ => true)
            .AllowAnyHeader()
            .AllowAnyMethod()
            .AllowCredentials();
    });
});

builder.Services.AddControllers(options =>
{
    var sysJson = options.OutputFormatters.OfType<SystemTextJsonOutputFormatter>().FirstOrDefault();
    if (sysJson != null) options.OutputFormatters.Remove(sysJson);
}).AddNewtonsoftJson();

// Configure DbContext with a runtime fail-safe:
// - Try to create a TodoContext using PostgreSQL (if connection string present). Attempt to open a connection and EnsureCreated().
// - If any of that fails, fall back to an InMemory provider so the app continues working in development.
// - Remove TodoContext and this logic for production scenarios; use a proper relational database with migrations.
builder.Services.AddScoped<DatabaseContext>(sp =>
{
    var config = sp.GetRequiredService<IConfiguration>();
    var conn = config.GetConnectionString("DefaultConnection");

    if (!string.IsNullOrWhiteSpace(conn))
    {
        try
        {
            var optionsBuilder = new DbContextOptionsBuilder<DatabaseContext>();
            optionsBuilder.UseNpgsql(conn);

            var ctx = new DatabaseContext(optionsBuilder.Options, config);

            // Try a lightweight connection check and ensure DB is created (development convenience).
            // If this throws, we'll fall back to InMemory below.
            try
            {
                ctx.Database.OpenConnection();
                try
                {
                    ctx.Database.ExecuteSqlRaw("SELECT 1");
                    ctx.Database.EnsureCreated();
                }
                finally
                {
                    ctx.Database.CloseConnection();
                }
            }
            catch (Exception dbEx)
            {
                Console.WriteLine($"Database connection or creation failed: {dbEx.GetType().Name}: {dbEx.Message}");
                throw; // Rethrow to outer catch for fallback
            }

            Console.WriteLine($"Connected to relational DB using connection string: {conn}");
            return ctx;
        }
        catch (Exception ex)
        {
            // Log and fall back to InMemory database for resilience in development.
            Console.WriteLine($"Falling back to InMemory DB because relational DB failed: {ex.GetType().Name}: {ex.Message}");
        }
    }

    var memOptions = new DbContextOptionsBuilder<DatabaseContext>();
    memOptions.UseInMemoryDatabase("TodoList");
    return new DatabaseContext(memOptions.Options, config);
});

// Make DbContext resolvable when a constructor asks for DbContext (not just DatabaseContext).
builder.Services.AddScoped<DbContext>(sp => sp.GetRequiredService<DatabaseContext>());

// Qualification domain services and repositories
builder.Services.AddScoped<IQualificationFactory, QualificationFactory>();
builder.Services.AddScoped<QualificationMapper>();
builder.Services.AddScoped<IQualificationRepository, QualificationRepository>();
builder.Services.AddScoped<QualificationService>();

// Dock domain services and repositories
builder.Services.AddScoped<IDockFactory, DockFactory>();
builder.Services.AddScoped<DockMapper>();
builder.Services.AddScoped<IDockRepository, DockRepository>();
builder.Services.AddScoped<DockService>();

// VesselType domain services and repositories
builder.Services.AddScoped<IVesselTypeFactory, VesselTypeFactory>();
builder.Services.AddScoped<VesselTypeMapper>();
builder.Services.AddScoped<IVesselTypeRepository, VesselTypeRepository>();
builder.Services.AddScoped<VesselTypeService>();

// Vessel domain services and repositories
builder.Services.AddScoped<IVesselFactory, VesselFactory>();
builder.Services.AddScoped<VesselMapper>();
builder.Services.AddScoped<IVesselRepository, VesselRepository>();
builder.Services.AddScoped<VesselService>();

// ShippingAgentRepresentative domain services and repositories
builder.Services.AddScoped<IShippingAgentRepresentativeFactory, ShippingAgentRepresentativeFactory>();
builder.Services.AddScoped<ShippingAgentRepresentativeMapper>();
builder.Services.AddScoped<IShippingAgentRepresentativeRepository, ShippingAgentRepresentativeRepository>();

// ShippingAgent domain services
builder.Services.AddScoped<IShippingAgentFactory, ShippingAgentFactory>();
builder.Services.AddScoped<IShippingAgentRepository, ShippingAgentRepository>();
builder.Services.AddScoped<ShippingAgentMapper>();

// PortAuthorityOfficer domain services and repositories
builder.Services.AddScoped<IPortAuthorityOfficerFactory, PortAuthorityOfficerFactory>();
builder.Services.AddScoped<PortAuthorityOfficerMapper>();
builder.Services.AddScoped<IPortAuthorityOfficerRepository, PortAuthorityOfficerRepository>();

// CargoManifest domain services
builder.Services.AddScoped<ICargoManifestFactory, CargoManifestFactory>();
builder.Services.AddScoped<CargoManifestMapper>();

// CrewManifest services
builder.Services.AddScoped<ICrewManifestFactory, CrewManifestFactory>();
builder.Services.AddScoped<CrewManifestMapper>();

// CrewMember services
builder.Services.AddScoped<ICrewMemberFactory, CrewMemberFactory>();
builder.Services.AddScoped<CrewMemberMapper>();

// Container services
builder.Services.AddScoped<IContainerFactory, ContainerFactory>();
builder.Services.AddScoped<ContainerMapper>();

// VesselVisitNotification domain services and repositories
builder.Services.AddScoped<IVesselVisitNotificationFactory, VesselVisitNotificationFactory>();
builder.Services.AddScoped<VesselVisitNotificationMapper>();
builder.Services.AddScoped<IVesselVisitNotificationRepository, VesselVisitNotificationRepository>();
builder.Services.AddScoped<VesselVisitNotificationService>();

// Docking schedule service (stateless, non-persistent)
builder.Services.AddScoped<DockingScheduleService>();

// Staff services and repository (required by StaffController & integration tests)
builder.Services.AddScoped<IStaffFactory, StaffFactory>();
builder.Services.AddScoped<IStaffRepository, StaffRepository>();
builder.Services.AddScoped<StaffMapper>();
builder.Services.AddScoped<StaffService>();

// PhysicalResource services and repository (required by PhysicalResourceController & tests)
builder.Services.AddScoped<IPhysicalResourceFactory, PhysicalResourceFactory>();
builder.Services.AddScoped<IPhysicalResourceRepository, PhysicalResourceRepository>();
builder.Services.AddScoped<PhysicalResourceMapper>();
builder.Services.AddScoped<PhysicalResourceService>();

// StorageArea factory, repository and mapper (used by PhysicalResourceService)
builder.Services.AddScoped<IStorageAreaFactory, StorageAreaFactory>();
builder.Services.AddScoped<IStorageAreaRepository, StorageAreaRepository>();
builder.Services.AddScoped<StorageAreaMapper>();
builder.Services.AddScoped<StorageAreaService>();

// User mapper and repository for application users
builder.Services.AddScoped<UserMapper>();
builder.Services.AddScoped<IUserRepository, UserRepository>();

// External identity repository for provider account linking
builder.Services.AddScoped<ExternalIdentityRepository>();

// Email service for sending activation emails (US 3.2.6)
builder.Services.AddScoped<EmailService>();

// Auth service for authentication and external identity linking
builder.Services.AddScoped<AuthService>();

// User service for admin user management
builder.Services.AddScoped<UserService>();

// Inserir após a linha 228
// Adicionar a configuração do cookie para cross-site (necessário para frontend em localhost e backend em servidor)
builder.Services.Configure<CookieAuthenticationOptions>(CookieUserAuthenticationHandler.SchemeName, options =>
{
    options.Cookie.SameSite = SameSiteMode.None;
    options.Cookie.SecurePolicy = CookieSecurePolicy.Always;
});

// Access log repository (for recording unauthorized attempts)
builder.Services.AddScoped<AccessLogRepository>();
// Access log application service (used by AccessLogController)
builder.Services.AddScoped<AccessLogService>();

// Authentication/Authorization configuration
builder.Services.AddAuthentication(options =>
{
    options.DefaultAuthenticateScheme = CookieUserAuthenticationHandler.SchemeName;
    options.DefaultChallengeScheme = CookieUserAuthenticationHandler.SchemeName;
})
.AddScheme<AuthenticationSchemeOptions, CookieUserAuthenticationHandler>(CookieUserAuthenticationHandler.SchemeName, null);

builder.Services.AddAuthorization();

// Public folder configuration
builder.Services.Configure<PublicFolderOptions>(builder.Configuration.GetSection("PublicFolder"));
// Ensure directories exist even if environment overrides are missing
builder.Services.PostConfigure<PublicFolderOptions>(options =>
{
    options.RootPath = string.IsNullOrWhiteSpace(options.RootPath)
        ? "/srv/port_public"
        : options.RootPath;
    options.AuditLogPath = string.IsNullOrWhiteSpace(options.AuditLogPath)
        ? "/var/log/port_public_access.log"
        : options.AuditLogPath;
    options.TempPath = string.IsNullOrWhiteSpace(options.TempPath)
        ? "/tmp/port_public_uploads"
        : options.TempPath;
});

builder.Services.AddSingleton<PublicFolderService>();

builder.Services.AddEndpointsApiExplorer();
builder.Services.AddSwaggerGen(c =>
{
    // Register operation filter that maps [FromForm] IFormFile parameters to multipart/form-data
    c.OperationFilter<Api.Swagger.FormFileOperationFilter>();
});

builder.Configuration.AddJsonFile("/etc/app/allowedIps.json",
    optional: true,
    reloadOnChange: true);


var app = builder.Build();

// Log effective environment early so it's visible in api.log
Console.WriteLine($"[INFO] Effective ASPNETCORE_ENVIRONMENT={builder.Environment.EnvironmentName}");

// Enable CORS so the API returns Access-Control-Allow-Origin for matching requests
// Use the local-dev policy in Development, otherwise use the permissive deploy policy.
if (app.Environment.IsDevelopment())
{
    app.UseCors("AllowLocalDev");
}
else
{
    // In non-development (DEI/prod) environments we use the permissive policy to "allow from anywhere"
    // Be sure this environment is internal/restricted and that you understand the security implications.
    app.UseCors("AllowAnyOriginForDeploy");
}

// Respect X-Forwarded-* headers (when the app runs behind a reverse proxy or load balancer).
// Note: For security, configure KnownProxies/KnownNetworks in configuration if the app is behind an untrusted network.
app.UseForwardedHeaders(new ForwardedHeadersOptions
{
    ForwardedHeaders = ForwardedHeaders.XForwardedFor | ForwardedHeaders.XForwardedProto
});

if (app.Environment.IsDevelopment())
{
    // Tag the browser session as coming from Swagger by setting a cookie on Swagger asset requests
    app.Use(async (context, next) =>
    {
        if (context.Request.Path.StartsWithSegments("/swagger", StringComparison.OrdinalIgnoreCase))
        {
            context.Response.Cookies.Append(
                "from-swagger",
                "1",
                new CookieOptions
                {
                    HttpOnly = false,
                    Secure = context.Request.IsHttps,
                    SameSite = SameSiteMode.Lax,
                    Path = "/"
                });
        }
        await next();
    });

    app.UseSwagger();
    app.UseSwaggerUI(c =>
    {
        c.SwaggerEndpoint("/swagger/v1/swagger.json", "API v1");
        c.RoutePrefix = "swagger";
    });
}

// In development, if using a relational DB ensure database is created so tables exist for quick testing.
if (app.Environment.IsDevelopment())
{
    using (var scope = app.Services.CreateScope())
    {
        var services = scope.ServiceProvider;
        try
        {
            var context = services.GetRequiredService<DatabaseContext>();
            context.Database.EnsureCreated();
        }
        catch (Exception ex)
        {
            Console.WriteLine($"Error ensuring database is created: {ex.Message}");
        }
    }
}

app.UseHttpsRedirection();

// Helper predicates
bool IsSwaggerAsset(HttpContext ctx)
    => ctx.Request.Path.StartsWithSegments("/swagger", StringComparison.OrdinalIgnoreCase);

bool IsFromSwaggerReferer(HttpContext ctx)
{
    var referer = ctx.Request.Headers["Referer"].ToString();
    return !string.IsNullOrWhiteSpace(referer) && referer.Contains("/swagger", StringComparison.OrdinalIgnoreCase);
}

// Always run authentication/authorization
app.UseAuthentication();

// Move AccessLog earlier so it captures blocked attempts without interfering with OAuth headers
app.UseMiddleware<AccessLogMiddleware>();

// Apply IP restriction early to avoid unnecessary work for unauthorized external requests
app.UseMiddleware<IpRestrictionMiddleware>();

// In Development, auto-authenticate requests initiated from Swagger UI so "Try it out" works
if (app.Environment.IsDevelopment())
{
    app.Use(async (context, next) =>
    {
        // For API calls kicked off from the Swagger UI page, inject a dev principal with broad roles
        if (!IsSwaggerAsset(context) && (IsFromSwaggerReferer(context) || context.Request.Cookies.ContainsKey("from-swagger")))
        {
            var identity = context.User?.Identity;
            var isAuth = identity != null && identity.IsAuthenticated;
            if (!isAuth)
            {
                var claims = new[]
                {
                    new Claim(ClaimTypes.NameIdentifier, "swagger-dev"),
                    new Claim(ClaimTypes.Name, "Swagger Dev"),
                    // Add common roles to satisfy [Authorize(Roles=...)] across controllers
                    new Claim(ClaimTypes.Role, "Admin"),
                    new Claim(ClaimTypes.Role, "LogisticsOperator"),
                    new Claim(ClaimTypes.Role, "PortAuthority"),
                    new Claim(ClaimTypes.Role, "ShippingAgentRepresentative")
                };
                context.User = new ClaimsPrincipal(new ClaimsIdentity(claims, "SwaggerDev"));
            }
        }
        await next();
    });
}

app.UseAuthorization();

// Remove header-based auth middleware to avoid altering OAuth headers

app.MapControllers();
// Ensure public folder temp directory exists
EnsurePublicFolderPaths(app.Services);

app.Run();

void EnsurePublicFolderPaths(IServiceProvider services)
{
    using var scope = services.CreateScope();
    var optionsMonitor = scope.ServiceProvider.GetRequiredService<IOptions<PublicFolderOptions>>();
    var options = optionsMonitor.Value;

    options.RootPath = EnsureWritableDirectory(options.RootPath, "RootPath");
    options.TempPath = EnsureWritableDirectory(options.TempPath, "TempPath");

    var logDir = Path.GetDirectoryName(options.AuditLogPath);
    if (!string.IsNullOrWhiteSpace(logDir))
    {
        var ensuredLogDir = EnsureWritableDirectory(logDir, "AuditLogPath");
        var logFile = Path.GetFileName(options.AuditLogPath) ?? "port_public_access.log";
        options.AuditLogPath = Path.Combine(ensuredLogDir, logFile);
    }
}

string EnsureWritableDirectory(string preferredPath, string name)
{
    try
    {
        Directory.CreateDirectory(preferredPath);
        return preferredPath;
    }
    catch (Exception ex) when (ex is UnauthorizedAccessException || ex is IOException)
    {
        Console.WriteLine($"[WARN] Unable to create {name} at '{preferredPath}' ({ex.Message}). Falling back to temp directory.");
        var fallback = Path.Combine(Path.GetTempPath(), $"port_public_{name.ToLowerInvariant()}");
        Directory.CreateDirectory(fallback);
        return fallback;
    }
}

// Minimal partial Program type to allow Microsoft.AspNetCore.Mvc.Testing's WebApplicationFactory<Program>
// to locate the entry point during integration tests.
public partial class Program { }
