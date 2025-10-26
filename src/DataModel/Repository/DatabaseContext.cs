using DataModel.Model;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Domain.Model.Dock.ValueObjects;
using Domain.Model.Shared;
using Domain.Model.Vessel.ValueObjects;
using Domain.Model.VesselType.ValueObjects;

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

    // Explicit DbSet properties for manifest and related entities to ensure EF maps them to the expected tables
    public virtual DbSet<VesselVisitNotificationModel> VesselVisitNotifications { get; set; } = null!;
    public virtual DbSet<CargoManifestModel> CargoManifests { get; set; } = null!;
    public virtual DbSet<CrewManifestModel> CrewManifests { get; set; } = null!;
    public virtual DbSet<ContainerModel> Containers { get; set; } = null!;
    public virtual DbSet<CrewMemberModel> CrewMembers { get; set; } = null!;
    public virtual DbSet<PortAuthorityOfficerModel> PortAuthorityOfficers { get; set; } = null!;
    public virtual DbSet<ShippingAgentRepresentativeModel> ShippingAgentRepresentatives { get; set; } = null!;
    public virtual DbSet<ShippingAgentModel> ShippingAgents { get; set; } = null!;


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

        ConfigureDockEntity(modelBuilder);

        ConfigureVesselEntity(modelBuilder);

        ConfigureVesselVisitNotificationEntity(modelBuilder);

        // Add any additional mapping here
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
                .IsRequired();
            
            b.HasOne(v => v.ShippingAgent)
                .WithMany()
                .HasForeignKey(v => v.OwnerId
                
                
                )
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

            v.HasOne(e => e.PortAuthorityOfficer)
                .WithMany()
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
            // if ContainerId is a natural/string key, keep it; otherwise consider change to numeric PK
            b.HasKey(e => e.ContainerId);
            b.ToTable("Container");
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
}
