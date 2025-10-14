using Microsoft.EntityFrameworkCore;
// Npgsql provider extensions are brought in via package reference; no additional using is required here.
using DataModel.Repository;
using Microsoft.Extensions.Configuration;
using Domain.Factories; // for IQualificationFactory / QualificationFactory
using DataModel.Mapper;  // for QualificationMapper
using Domain.Repository; // for IQualificationRepository
using Application.Services; // for QualificationService

var builder = WebApplication.CreateBuilder(args);

builder.Services.AddControllers();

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

// Register domain factories, mappers, repositories and services for DI
builder.Services.AddScoped<IQualificationFactory, QualificationFactory>();
builder.Services.AddScoped<QualificationMapper>();
builder.Services.AddScoped<IQualificationRepository, QualificationRepository>();
builder.Services.AddScoped<QualificationService>();

builder.Services.AddEndpointsApiExplorer();
builder.Services.AddSwaggerGen();

var app = builder.Build();

if (app.Environment.IsDevelopment())
{
    app.UseSwagger();
    app.UseSwaggerUI();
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

app.UseAuthorization();

app.MapControllers();

app.Run();