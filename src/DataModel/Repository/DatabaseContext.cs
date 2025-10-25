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
    /// The Vessels table
    /// </summary>
    public virtual DbSet<VesselModel> Vessels { get; set; } = null!;

    /// <summary>
    /// The VesselTypes table
    /// </summary>
    public virtual DbSet<VesselTypeModel> VesselTypes { get; set; } = null!;

    /// <summary>
    /// The PhysicalResources table
    /// </summary>
    public virtual DbSet<PhysicalResourceModel> PhysicalResources { get; set; } = null!;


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
        ConfigureVesselTypeEntity(modelBuilder);

        ConfigureQualificationEntity(modelBuilder);

        ConfigureStaffEntity(modelBuilder);
        
        ConfigureDockEntity(modelBuilder);

        ConfigureVesselEntity(modelBuilder);


        // Add any additional mapping here

        ConfigurePhysicalResourceEntity(modelBuilder);
    }

    /// <summary>
    /// Configure the Qualification entity
    /// </summary>
    /// <param name="modelBuilder">
    /// The ModelBuilder
    /// </param>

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

            // Previously this embedded PhysicalResource as an owned value object on Staff which
            // caused PhysicalResourceModel to be configured as 'owned'. We now persist physical
            // resources in their own table, so model PhysicalResourceModel is a regular entity.
            // Map a FK column "PhysicalResourceId" on staff table to reference PhysicalResourceModel.Id
            b.HasOne<PhysicalResourceModel>()
                .WithMany()
                .HasForeignKey("PhysicalResourceId")
                .IsRequired(false)
                .OnDelete(DeleteBehavior.SetNull);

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
    
    private void ConfigureQualificationEntity(ModelBuilder modelBuilder)
    {
        modelBuilder.Entity<QualificationDataModel>(b =>
        {
            b.HasKey(e => e.Id);
            b.Property(e => e.Id).ValueGeneratedOnAdd();
            b.ToTable("qualifications");
        });
    }

    /// <summary>
    /// Configure the Dock entity
    /// </summary>
    /// <param name="modelBuilder">
    /// The ModelBuilder
    /// </param>
    private void ConfigureDockEntity(ModelBuilder modelBuilder)
    {
        modelBuilder.Entity<DockDataModel>(b =>
        {
            b.HasKey(e => e.Id);
            b.Property(e => e.Id).ValueGeneratedOnAdd();
            b.ToTable("docks");


            // Many-to-Many Configuration
            b.HasMany(e => e.VesselTypes)
                .WithMany()
                .UsingEntity(j => j.ToTable("dock_vesseltypes"));
        });
    }

    /// <summary>
    /// Configure the Vessel entity
    /// </summary>
    /// <param name="modelBuilder">
    /// The ModelBuilder
    /// </param>
    private void ConfigureVesselEntity(ModelBuilder modelBuilder)
    {
        modelBuilder.Entity<VesselModel>(b =>
        {
            b.HasKey(e => e.Id);
            b.Property(e => e.Id).ValueGeneratedOnAdd();
            b.ToTable("Vessel");


            b.HasOne(v => v.VesselType)
                .WithMany()
                .HasForeignKey(v => v.VesselTypeId)
                .IsRequired();

            b.HasOne(v => v.Dock)
                .WithMany()
                .HasForeignKey(v => v.DockId)
                .IsRequired();
        });
    }

    /// <summary>
    /// Configure the VesselType entity
    /// </summary>
    /// <param name="modelBuilder">
    /// The ModelBuilder
    /// </param>
    private void ConfigureVesselTypeEntity(ModelBuilder modelBuilder)
    {
        modelBuilder.Entity<VesselTypeModel>(b =>
        {
            b.HasKey(e => e.Id);
            b.Property(e => e.Id).ValueGeneratedOnAdd();
            b.ToTable("VesselType");
        });
    }

    private static void ConfigurePhysicalResourceEntity(ModelBuilder modelBuilder)
    {
        modelBuilder.Entity<PhysicalResourceModel>(b =>
        {
            b.HasKey(e => e.Id);
            b.Property(e => e.Id).ValueGeneratedOnAdd();
            b.ToTable("physical_resources");

            // Business identifier / code
            b.Property(e => e.PhysicalResourceId).HasMaxLength(20);
            b.HasIndex(e => e.PhysicalResourceId).IsUnique();

            // Map AssignedDockName and AssignedStorageAreaId explicitly to lower-case column names
            // to match typical PostgreSQL naming and avoid quoted identifier mismatches.
            b.Property(e => e.AssignedDockName)
                .HasColumnName("assigned_dock_name")
                .HasMaxLength(100);

            b.Property(e => e.AssignedStorageAreaId)
                .HasColumnName("assigned_storage_area_id");

            // Configure many-to-many between PhysicalResourceModel and QualificationDataModel
            // so a single Qualification can be associated with multiple PhysicalResources and vice-versa.
            b.HasMany(e => e.Qualifications)
                .WithMany()
                .UsingEntity(j => j.ToTable("physicalresource_qualifications"));
        });
    }
}
