using DataModel.Model;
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
    ///  The Staff table
    /// </summary>
    public virtual DbSet<StaffModel> Staff { get; set; } = null!;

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

        ConfigureStaffEntity(modelBuilder);

        // Add any additional mapping here
    }

    /// <summary>
    /// Configure the Staff entity mapping
    /// </summary>
    /// <param name="modelBuilder">
    /// The ModelBuilder
    /// </param>
    private static void ConfigureStaffEntity(ModelBuilder modelBuilder)
    {
        modelBuilder.Entity<StaffModel>(b =>
        {
            b.HasKey(e => e.Id);
            b.Property(e => e.Id).ValueGeneratedOnAdd();
            b.ToTable("staff");

            // Map PhysicalResource reference as a FK column "PhysicalResourceId"
            b.OwnsOne(e => e.PhysicalResource, pr =>
            {
                // If PhysicalResourceModel is stored as a separate table, we could map a relationship;
                // but PhysicalResourceModel only has Id currently, so store FK on staff table as PhysicalResourceId
                pr.Property(p => p.Id).HasColumnName("PhysicalResourceId");
            });

            // Map OperationalWindow (Dictionary<string,string>) to JSON using a ValueConverter
            var opWindowConverter = new Microsoft.EntityFrameworkCore.Storage.ValueConversion.ValueConverter<Dictionary<string, string>, string>(
                v => System.Text.Json.JsonSerializer.Serialize(v, (System.Text.Json.JsonSerializerOptions?)null),
                v => System.Text.Json.JsonSerializer.Deserialize<Dictionary<string, string>>(v, (System.Text.Json.JsonSerializerOptions?)null) ?? new Dictionary<string, string>());

            var opProp = b.Property(e => e.OperationalWindow)
                .HasConversion(opWindowConverter)
                .HasColumnName("OperationalWindow");

            // Prefer jsonb when using Npgsql
            try
            {
                // Attempt to set provider-specific type; if Npgsql isn't available at design time this may throw and will be ignored
                var npgsqlType = "jsonb";
                opProp.HasColumnType(npgsqlType);
            }
            catch
            {
                // Ignore if provider-specific configuration not available at design time
            }
        });
    }

    /// <summary>
    /// Configure the Qualification entity mapping
    /// </summary>
    /// <param name="modelBuilder">
    /// The ModelBuilder
    /// </param>
    private static void ConfigureQualificationEntity(ModelBuilder modelBuilder)
    {
        ConfigureQualificationEntity(modelBuilder);

        ConfigureDockEntity(modelBuilder);
        
        ConfigureVesselTypeEntity(modelBuilder);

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
        });
    }
    
    private void ConfigureVesselTypeEntity(ModelBuilder modelBuilder)
    {
        modelBuilder.Entity<VesselTypeModel>(b =>
        {
            b.HasKey(e => e.Id);
            b.Property(e => e.Id).ValueGeneratedOnAdd();
            b.ToTable("vesselTypes");
        });
    }
}

