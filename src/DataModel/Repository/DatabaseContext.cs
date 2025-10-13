using DataModel.Model;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;

namespace DataModel.Repository;

public class DatabaseContext : DbContext
{
    private readonly IConfiguration? _configuration;

    // Preferred: use this constructor in DI. The configuration param is optional.
    public DatabaseContext(DbContextOptions<DatabaseContext> options, IConfiguration? configuration = null)
        : base(options)
    {
        _configuration = configuration;
        // avoid Database.EnsureCreated() here for production; use migrations instead
    }

    public virtual DbSet<QualificationDataModel> Qualifications { get; set; } = null!;

    // Fallback when running outside DI (design-time or direct use)
    protected override void OnConfiguring(DbContextOptionsBuilder optionsBuilder)
    {
        if (!optionsBuilder.IsConfigured && _configuration != null)
        {
            var conn = _configuration.GetConnectionString("DefaultConnection");
            if (!string.IsNullOrWhiteSpace(conn))
                optionsBuilder.UseNpgsql(conn);
        }
    }

    // Model configuration
    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        modelBuilder.Entity<QualificationDataModel>(b =>
        {
            b.HasKey(e => e.Id);
            b.Property(e => e.Id).ValueGeneratedOnAdd();
            b.ToTable("qualifications");
        });

        // Add any additional mapping here
    }
}