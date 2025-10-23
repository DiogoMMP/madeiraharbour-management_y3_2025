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


            // Many-to-Many Configuration
            b.HasMany(e => e.VesselTypes)
                .WithMany()
                .UsingEntity(j => j.ToTable("dock_vesseltypes"));
        });

        modelBuilder.Owned<DockId>();
        modelBuilder.Owned<DockName>();
        modelBuilder.Owned<Length>();
        modelBuilder.Owned<Depth>();
        modelBuilder.Owned <MaxDraft>();
        modelBuilder.Owned<Location>();
    }

    private void ConfigureVesselEntity(ModelBuilder modelBuilder)
    {
        modelBuilder.Entity<VesselModel>(b =>
        {
            b.HasKey(e => e.Id);
            b.Property(e => e.Id).ValueGeneratedOnAdd();
            b.ToTable("Vessel");


            // One-to-One Configuration
            b.HasOne(e => e.VesselType)
                .WithOne()
                .HasForeignKey<VesselModel>(e => e.VesselType);

            // One-to-One Configuration
            b.HasOne(e => e.Dock)
                .WithOne()
                .HasForeignKey<VesselModel>(e => e.Dock);
        });

        modelBuilder.Owned<IMO>();
        modelBuilder.Owned<VesselName>();
        modelBuilder.Owned<Size>();
    }

    private void ConfigureVesselTypeEntity(ModelBuilder modelBuilder)
    {
        modelBuilder.Entity<VesselTypeModel>(b =>
        {
            b.HasKey(e => e.Id);
            b.Property(e => e.Id).ValueGeneratedOnAdd();
            b.ToTable("VesselType");
        });

        modelBuilder.Owned<VesselTypeName>();
        modelBuilder.Owned<Description>();
        modelBuilder.Owned<Capacity>();
        modelBuilder.Owned<Rows>();
        modelBuilder.Owned <Bays>();
        modelBuilder.Owned<Tiers>();
    }
}
