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
        // Development-time convenience: ensure the database exists and the schema is created.
        // This will create tables based on the current model when the application starts.
        // In production you should manage schema changes via EF Migrations.
        try
        {
            // If the provider is not available or connection fails, this may throw; swallow to avoid crashing startup.
            this.Database.EnsureCreated();
        }
        catch
        {
            // Intentionally ignored: if the DB can't be created here we let the application continue and report errors
            // at the point of use (e.g. repository calls). For robust deployments use migrations.
        }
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
    /// The StorageAreas table
    /// </summary>
    public virtual DbSet<StorageAreaModel> StorageAreas { get; set; } = null!;

    /// <summary>
    /// The Containers table (persistence model for containers associated with storage areas)
    /// </summary>
    public virtual DbSet<ContainerModel> Containers { get; set; } = null!;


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

        ConfigureStorageAreaEntity(modelBuilder);
        ConfigureContainerEntity(modelBuilder);

        // Add any additional mapping here

        ConfigurePhysicalResourceEntity(modelBuilder);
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
            
            // Map the AssignedPhysicalResourceId as a string column. The DB column must match this type.
            b.Property(e => e.AssignedPhysicalResourceId)
                .HasColumnName("assigned_physical_resource_id");
            
            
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
            
            b.HasMany(e => e.Qualifications)
                .WithMany()
                .UsingEntity(j => j.ToTable("staff_qualifications"));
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

            b.Property(e => e.AssignedDockId)
                .HasColumnName("assigned_dock_id");

            b.Property(e => e.AssignedStorageAreaId)
                .HasColumnName("assigned_storage_area_id");

            // Configure many-to-many between PhysicalResourceModel and QualificationDataModel
            // so a single Qualification can be associated with multiple PhysicalResources and vice-versa.
            b.HasMany(e => e.Qualifications)
                .WithMany()
                .UsingEntity(j => j.ToTable("physicalresource_qualifications"));
        });
    }

    private static void ConfigureStorageAreaEntity(ModelBuilder modelBuilder)
    {
        modelBuilder.Entity<StorageAreaModel>(b =>
        {
            b.HasKey(e => e.Id);
            b.Property(e => e.Id).ValueGeneratedOnAdd();
            b.ToTable("storage_areas");

            b.Property(e => e.StorageId).HasMaxLength(20);
            b.HasIndex(e => e.StorageId).IsUnique();

            b.Property(e => e.Ocuppancy).HasColumnName("ocuppancy");
            b.Property(e => e.StorageType).HasMaxLength(50).HasColumnName("storage_type");
            b.Property(e => e.Capacity).HasColumnName("capacity");
            b.Property(e => e.Location).HasMaxLength(200).HasColumnName("location");
            b.Property(e => e.Rows).HasColumnName("rows");
            b.Property(e => e.Bays).HasColumnName("bays");
            b.Property(e => e.Tiers).HasColumnName("tiers");

            // Distances serialized JSON column
            var distancesProp = b.Property(e => e.Distances)
                .HasColumnName("distances");
            try
            {
                distancesProp.HasColumnType("jsonb");
            }
            catch
            {
                // ignore if provider-specific configuration not available at design time
            }

            // One-to-many relationship: StorageArea -> Containers
            b.HasMany(e => e.Containers)
                .WithOne()
                .HasForeignKey("StorageAreaId")
                .OnDelete(DeleteBehavior.Cascade);
        });
    }

    private static void ConfigureContainerEntity(ModelBuilder modelBuilder)
    {
        modelBuilder.Entity<ContainerModel>(b =>
        {
            b.HasKey(e => e.ContainerId);
            b.Property(e => e.ContainerId).HasMaxLength(50).HasColumnName("container_id");
            b.ToTable("storagearea_containers");

            b.Property(e => e.CargoTeu).HasColumnName("cargo_teu");
            b.Property(e => e.CargoType).HasMaxLength(50).HasColumnName("cargo_type");
            b.Property(e => e.Description).HasMaxLength(500).HasColumnName("description");
            b.Property(e => e.Row).HasColumnName("row");
            b.Property(e => e.Bay).HasColumnName("bay");
            b.Property(e => e.Tier).HasColumnName("tier");
            b.Property(e => e.SizeTeu).HasColumnName("size_teu");

            // Shadow FK to StorageAreaModel (configured in StorageArea entity mapping)
            b.Property<long>("StorageAreaId").HasColumnName("storage_area_id");
        });
    }
}
