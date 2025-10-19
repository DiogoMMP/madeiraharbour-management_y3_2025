using DataModel.Model;
using System.Text.Json;
using Microsoft.EntityFrameworkCore.Storage.ValueConversion;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;

namespace DataModel.Repository;

/// <summary>
/// Database context for the application.
/// </summary>
public class DatabaseContext : DbContext
{
    private readonly IConfiguration? _configuration;

    /// <summary>
    /// Preferred: use this constructor in DI. The configuration param is optional.
    /// </summary>
    /// <param name="options">
    /// List of DbContextOptions
    /// </param> 
    /// <param name="configuration">
    /// Optional IConfiguration for connection string fallback
    /// </param> 
    public DatabaseContext(DbContextOptions<DatabaseContext> options, IConfiguration? configuration = null)
        : base(options)
    {
        _configuration = configuration;
        // avoid Database.EnsureCreated() here for production; use migrations instead
    }

    /// <summary>
    ///  The Qualifications table
    /// </summary>
    public virtual DbSet<QualificationDataModel> Qualifications { get; set; } = null!;

    /// <summary>
    /// The Docks table
    /// </summary>
    public virtual DbSet<DockDataModel> Docks { get; set; } = null!;

    /// <summary>
    /// Fallback configuration if not already configured (e.g., design-time tools).
    /// </summary>
    /// <param name="optionsBuilder">
    /// The DbContextOptionsBuilder
    /// </param> 
    protected override void OnConfiguring(DbContextOptionsBuilder optionsBuilder)
    {
        if (!optionsBuilder.IsConfigured && _configuration != null)
        {
            var conn = _configuration.GetConnectionString("DefaultConnection");
            if (!string.IsNullOrWhiteSpace(conn))
                optionsBuilder.UseNpgsql(conn);
        }
    }

    /// <summary>
    /// Configure the model mappings here
    /// </summary>
    /// <param name="modelBuilder">
    /// The ModelBuilder
    /// </param> 
    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        ConfigureQualificationEntity(modelBuilder);

        ConfigureDockEntity(modelBuilder);

        // Add any additional mapping here
    }
    
    private void ConfigureQualificationEntity(ModelBuilder modelBuilder)
    {
        modelBuilder.Entity<QualificationDataModel>(b =>
        {
            b.HasKey(e => e.Id);
            b.Property(e => e.Id).ValueGeneratedOnAdd();
            b.ToTable("qualifications");
        });
    }
    
    private void ConfigureDockEntity(ModelBuilder modelBuilder)
    {
        modelBuilder.Entity<DockDataModel>(b =>
        {
            b.HasKey(e => e.Id);
            b.Property(e => e.Id).ValueGeneratedOnAdd();
            b.ToTable("docks");
            
            var converter = new ValueConverter<Dictionary<string, decimal>, string>(
                v => JsonSerializer.Serialize(v, (JsonSerializerOptions?)null),
                v => JsonSerializer.Deserialize<Dictionary<string, decimal>>(v, (JsonSerializerOptions?)null) ?? new Dictionary<string, decimal>());

            // Use a variable so we can conditionally set provider-specific column type
            var dockDistanceProp = b.Property(e => e.DockDistance)
                .HasConversion(converter)
                .HasColumnName("DockDistance");

            // If using Npgsql (PostgreSQL), prefer jsonb column
            try
            {
                if (Database.IsNpgsql())
                {
                    dockDistanceProp.HasColumnType("jsonb");
                }
            }
            catch
            {
                // Database provider might not be available at design-time; ignore
            }
        });
    }
}

