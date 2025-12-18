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
    /// The VesselVisitNotifications table
    /// </summary>
    public virtual DbSet<VesselVisitNotificationModel> VesselVisitNotifications { get; set; } = null!;
    
    /// <summary>
    /// The CargoManifests table
    /// </summary>
    public virtual DbSet<CargoManifestModel> CargoManifests { get; set; } = null!;
    
    /// <summary>
    /// The CrewManifests table
    /// </summary>
    public virtual DbSet<CrewManifestModel> CrewManifests { get; set; } = null!;
    
    /// <summary>
    /// The Containers table
    /// </summary>
    public virtual DbSet<ContainerModel> Containers { get; set; } = null!;
    
    /// <summary>
    /// The CrewMembers table
    /// </summary>
    public virtual DbSet<CrewMemberModel> CrewMembers { get; set; } = null!;
    
    /// <summary>
    /// The PortAuthorityOfficers table
    /// </summary>
    public virtual DbSet<PortAuthorityOfficerModel> PortAuthorityOfficers { get; set; } = null!;
    
    /// <summary>
    /// The ShippingAgentRepresentatives table
    /// </summary>
    public virtual DbSet<ShippingAgentRepresentativeModel> ShippingAgentRepresentatives { get; set; } = null!;
    
    /// <summary>
    /// The ShippingAgents table
    /// </summary>
    public virtual DbSet<ShippingAgentModel> ShippingAgents { get; set; } = null!;
    
    /// <summary>
    /// The PhysicalResources table
    /// </summary>
    public virtual DbSet<PhysicalResourceModel> PhysicalResources { get; set; } = null!;

    /// <summary>
    /// The StorageAreas table
    /// </summary>
    public virtual DbSet<StorageAreaModel> StorageAreas { get; set; } = null!;
    
    
    /// <summary>
    ///  The Staff table
    /// </summary>
    public virtual DbSet<StaffModel> Staff { get; set; } = null!;

    /// <summary>
    /// The Users table (application users separate from staff)
    /// </summary>
    public virtual DbSet<UserModel> Users { get; set; } = null!;

    /// <summary>
    /// The External Identities table linking provider accounts to application users
    /// </summary>
    public virtual DbSet<ExternalIdentityModel> ExternalIdentities { get; set; } = null!;

    /// <summary>
    /// The Access Logs table
    /// </summary>
    public virtual DbSet<AccessLogModel> AccessLogs { get; set; } = null!;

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

        // Ensure ShippingAgent mapping is configured (was defined but not called previously)
        ConfigureShippingAgentEntity(modelBuilder);

        ConfigureQualificationEntity(modelBuilder);

        ConfigureDockEntity(modelBuilder);

        ConfigureVesselEntity(modelBuilder);

        ConfigureVesselVisitNotificationEntity(modelBuilder);

        ConfigureStaffEntity(modelBuilder);
        
        ConfigurePhysicalResourceEntity(modelBuilder);
        
        ConfigureStorageAreaEntity(modelBuilder);

        ConfigureExternalEntity(modelBuilder);

        ConfigureAccessLogEntity(modelBuilder);
    }

    /// <summary>
    /// Configure the Qualification entity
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
            b.ToTable("Qualification");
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
            b.ToTable("Dock");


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
                .IsRequired(false)
                .OnDelete(DeleteBehavior.SetNull);
            
            b.HasOne(v => v.ShippingAgent)
                .WithMany()
                // Explicitly map the FK property and name the constraint to keep SQL stable across providers
                .HasForeignKey(v => v.OwnerId)
                .HasConstraintName("FK_Vessel_ShippingAgent_OwnerId")
                .IsRequired();

            // Map the CLR property to the actual DB column name (use lower-case to match PostgreSQL default)
            b.Property(v => v.OwnerId).HasColumnName("ownerid");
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
    
    private void ConfigureShippingAgentEntity(ModelBuilder modelBuilder)
    {
        modelBuilder.Entity<ShippingAgentModel>(b =>
        {
            b.HasKey(e => e.Id);
            b.Property(e => e.Id).ValueGeneratedOnAdd();
            b.ToTable("ShippingAgent");
        });
    }


    /// <summary>
    /// Configure the VesselVisitNotification entity
    /// </summary>
    /// <param name="modelBuilder">
    /// The ModelBuilder
    /// </param>
    private void ConfigureVesselVisitNotificationEntity(ModelBuilder modelBuilder)
    {
        modelBuilder.Entity<VesselVisitNotificationModel>(v =>
        {
            v.HasKey(e => e.Id);
            v.Property(e => e.Id).ValueGeneratedOnAdd();
            v.ToTable("VesselVisitNotification");

            // Relationships with other aggregates (keep simple: let EF infer FKs where possible)
            v.HasOne(e => e.Vessel)
                .WithMany()
                .OnDelete(DeleteBehavior.Restrict);

            // Make PortAuthorityOfficer relationship optional (FK column nullable) — keep it simple like AssignedDock
            v.HasOne(e => e.PortAuthorityOfficer)
                .WithMany()
                .IsRequired(false)
                .OnDelete(DeleteBehavior.Restrict);


             v.HasOne(e => e.ShippingAgentRepresentative)
                .WithMany()
                .OnDelete(DeleteBehavior.Restrict);

            // CargoManifest and CrewManifest are one-to-one dependent entities (they hold the FK)
            v.HasOne(e => e.CargoManifest)
                .WithOne(cm => cm.VesselVisitNotification)
                .HasForeignKey<CargoManifestModel>(cm => cm.VesselVisitNotificationId)
                .OnDelete(DeleteBehavior.Restrict);

            v.HasOne(e => e.CrewManifest)
                .WithOne(cm => cm.VesselVisitNotification)
                .HasForeignKey<CrewManifestModel>(cm => cm.VesselVisitNotificationId)
                .OnDelete(DeleteBehavior.Restrict);

            v.HasOne(e => e.AssignedDock)
                .WithMany()
                .OnDelete(DeleteBehavior.SetNull);

            // Configure arrival/departure date value objects as owned types so they don't become separate entity types
            v.OwnsOne(e => e.DateArrival, da =>
            {
                da.Property(d => d.Day).HasColumnName("DateArrival_Day");
                da.Property(d => d.Month).HasColumnName("DateArrival_Month");
                da.Property(d => d.Year).HasColumnName("DateArrival_Year");
            });

            v.OwnsOne(e => e.DateDeparture, dd =>
            {
                dd.Property(d => d.Day).HasColumnName("DateDeparture_Day");
                dd.Property(d => d.Month).HasColumnName("DateDeparture_Month");
                dd.Property(d => d.Year).HasColumnName("DateDeparture_Year");
            });
        });

        // Configure CargoManifestModel and its containers (one-to-many)
        modelBuilder.Entity<CargoManifestModel>(b =>
        {
            b.HasKey(e => e.Id);
            b.Property(e => e.Id).ValueGeneratedOnAdd();
            b.ToTable("CargoManifest");

            b.HasMany(e => e.Containers)
                .WithOne(c => c.CargoManifest)
                .HasForeignKey(c => c.CargoManifestId)
                .OnDelete(DeleteBehavior.Cascade);
        });

        modelBuilder.Entity<ContainerModel>(b =>
        {
            // switch to numeric Id primary key (DB-generated) and keep ContainerId as business identifier
            b.HasKey(e => e.Id);
            b.Property(e => e.Id).ValueGeneratedOnAdd();
            b.ToTable("Container");

            // ContainerId is business identifier but not the PK: allow duplicates across different manifests
            b.Property(e => e.ContainerId).HasMaxLength(50);
            // optional: non-unique index to speed lookups if needed
            b.HasIndex(e => e.ContainerId).HasDatabaseName("IX_Container_ContainerId");
        });

        modelBuilder.Entity<CrewManifestModel>(b =>
        {
            b.HasKey(e => e.Id);
            b.Property(e => e.Id).ValueGeneratedOnAdd();
            b.ToTable("CrewManifest");

            b.HasMany(e => e.CrewMembers)
                .WithMany()
                .UsingEntity(j => j.ToTable("manifest_crewmembers"));

            // one-to-one back to VesselVisitNotification (dependent side holds FK)
            b.HasOne(e => e.VesselVisitNotification)
                .WithOne(v => v.CrewManifest)
                .HasForeignKey<CrewManifestModel>(cm => cm.VesselVisitNotificationId)
                .OnDelete(DeleteBehavior.Restrict);
        });

        modelBuilder.Entity<CrewMemberModel>(b =>
        {
            b.HasKey(e => e.Id);
            b.Property(e => e.Id).ValueGeneratedOnAdd();
            b.ToTable("CrewMember");
        });

        // Ensure these related entities map to the expected table names (avoid EF using CLR type names)
        modelBuilder.Entity<PortAuthorityOfficerModel>(b =>
        {
            b.HasKey(e => e.Id);
            b.Property(e => e.Id).ValueGeneratedOnAdd();
            b.ToTable("PortAuthorityOfficer");
        });

        modelBuilder.Entity<ShippingAgentRepresentativeModel>(b =>
        {
            b.HasKey(e => e.Id);
            b.Property(e => e.Id).ValueGeneratedOnAdd();
            b.ToTable("ShippingAgentRepresentative");
        });

        modelBuilder.Entity<ShippingAgentModel>(b =>
        {
            b.HasKey(e => e.Id);
            b.Property(e => e.Id).ValueGeneratedOnAdd();
            b.ToTable("ShippingAgent");
        });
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
    /// Configure the PhysicalResource entity mapping
    /// </summary>
    /// <param name="modelBuilder">
    /// The ModelBuilder
    /// </param>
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

            // OperationalWindow mapping: store per-day dictionary as JSON/JSONB in the DB
            var prOpWindowConverter = new Microsoft.EntityFrameworkCore.Storage.ValueConversion.ValueConverter<Dictionary<string, string>, string>(
                v => System.Text.Json.JsonSerializer.Serialize(v, (System.Text.Json.JsonSerializerOptions?)null),
                v => System.Text.Json.JsonSerializer.Deserialize<Dictionary<string, string>>(v, (System.Text.Json.JsonSerializerOptions?)null) ?? new Dictionary<string, string>());

            var prOpProp = b.Property(e => e.OperationalWindow)
                .HasConversion(prOpWindowConverter)
                .HasColumnName("OperationalWindow");

            try
            {
                prOpProp.HasColumnType("jsonb");
            }
            catch
            {
                // ignore provider-specific configuration failures at design time
            }
        });
    }

    /// <summary>
    /// Configure the StorageArea entity mapping
    /// </summary>
    /// <param name="modelBuilder">
    /// The ModelBuilder
    /// </param>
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
    
    private void ConfigureExternalEntity(ModelBuilder modelBuilder)
    {
        modelBuilder.Entity<ExternalIdentityModel>(b =>
        {
            b.HasKey(e => e.Id);
            b.Property(e => e.Id).ValueGeneratedOnAdd();
            b.ToTable("ExternalIdentity");

            b.Property(e => e.Provider).HasMaxLength(50).IsRequired();
            b.Property(e => e.ProviderId).HasMaxLength(200).IsRequired();
            b.Property(e => e.UserId).HasMaxLength(100).IsRequired();

            // Enforce uniqueness to prevent duplicate links: (provider, providerid)
            b.HasIndex(e => new { e.Provider, e.ProviderId }).IsUnique().HasDatabaseName("UX_ExternalIdentity_Provider_ProviderId");
        });
    }
    
    private void ConfigureAccessLogEntity(ModelBuilder modelBuilder)
    {
        modelBuilder.Entity<AccessLogModel>(b =>
        {
            b.HasKey(e => e.Id);
            b.Property(e => e.Id).ValueGeneratedOnAdd();
            b.ToTable("AccessLog");
            b.Property(e => e.UserName).HasMaxLength(100);
            b.Property(e => e.Role).HasMaxLength(256);
            b.Property(e => e.Method).HasMaxLength(10);
            b.Property(e => e.Path).HasMaxLength(512);
            b.Property(e => e.RemoteIp).HasMaxLength(50);
            b.HasIndex(e => e.Timestamp);
        });
    }
}
