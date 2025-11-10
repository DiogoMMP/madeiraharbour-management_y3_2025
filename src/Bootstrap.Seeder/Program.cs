namespace Bootstrap.Seeder;

using System;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using DataModel.Repository;
using Npgsql;
using DataInject;

internal static class Program
{
    static int Main(string[] args)
    {
        Console.WriteLine("\nBootstrap.Seeder starting...");

        var builder = new ConfigurationBuilder()
            .SetBasePath(AppContext.BaseDirectory)
            .AddJsonFile("appsettings.json", optional: true, reloadOnChange: false)
            .AddEnvironmentVariables();

        var config = builder.Build();
        var conn = config.GetConnectionString("DefaultConnection");

        if (string.IsNullOrWhiteSpace(conn))
        {
            Console.WriteLine("No connection string found in appsettings.json (DefaultConnection).");
            return 1;
        }

        try
        {
            DropAllTables(conn);
            Console.WriteLine("Drop commands executed (if tables existed).");
        }
        catch (Exception ex)
        {
            Console.WriteLine($"Error executing drop commands: {ex}");
            return 2;
        }

        var optionsBuilder = new DbContextOptionsBuilder<DatabaseContext>();
        optionsBuilder.UseNpgsql(conn);

        using var context = new DatabaseContext(optionsBuilder.Options, config);

        try
        {
            Console.WriteLine("Connecting to database...");
            context.Database.OpenConnection();

            Console.WriteLine("Ensuring database structure exists (EnsureCreated)...");
            context.Database.EnsureCreated();

            SeedData(context);

            Console.WriteLine("\nSeeding completed successfully.");
            return 0;
        }
        catch (Exception ex)
        {
            Console.WriteLine($"Error during seeding: {ex}");
            return 2;
        }
    }

    private static void SeedData(DatabaseContext ctx)
    {
        VesselTypeInjector.Seed(ctx);
        DockInjector.Seed(ctx);
        ShippingAgentInjector.Seed(ctx);
        ShippingAgentRepresentativeInjector.Seed(ctx);
        PortAuthorityOfficerInjector.Seed(ctx);
        VesselInjector.Seed(ctx);
        StorageAreaInjector.Seed(ctx);
        VesselVisitNotificationInjector.Seed(ctx);
        QualificationInjector.Seed(ctx);
        PhysicalResourceInjector.Seed(ctx);
        StaffInjector.Seed(ctx);
    }

    private static void DropAllTables(string connectionString)
    {
        if (string.IsNullOrWhiteSpace(connectionString))
            throw new ArgumentException("Connection string is null or empty", nameof(connectionString));

        var sql = @"
            DROP TABLE IF EXISTS physicalresource_qualifications CASCADE;
            DROP TABLE IF EXISTS physical_resources CASCADE;
            DROP TABLE IF EXISTS staff_qualifications CASCADE;
            DROP TABLE IF EXISTS ""Qualification"" CASCADE;
            DROP TABLE IF EXISTS staff CASCADE;
            DROP TABLE IF EXISTS dock_vesseltypes CASCADE;
            DROP TABLE IF EXISTS ""Container"" CASCADE;
            DROP TABLE IF EXISTS storage_areas CASCADE;
            DROP TABLE IF EXISTS ""CargoManifest"" CASCADE;
            DROP TABLE IF EXISTS manifest_crewmembers CASCADE;
            DROP TABLE IF EXISTS ""CrewMember"" CASCADE;
            DROP TABLE IF EXISTS ""CrewManifest"" CASCADE;
            DROP TABLE IF EXISTS ""VesselVisitNotification"" CASCADE;
            DROP TABLE IF EXISTS ""PortAuthorityOfficer"" CASCADE;
            DROP TABLE IF EXISTS ""ShippingAgentRepresentative"" CASCADE;
            DROP TABLE IF EXISTS ""Vessel"" CASCADE;
            DROP TABLE IF EXISTS ""Dock"" CASCADE;
            DROP TABLE IF EXISTS ""ShippingAgent"" CASCADE;
            DROP TABLE IF EXISTS ""VesselType"" CASCADE;
        ";

        using var conn = new NpgsqlConnection(connectionString);
        conn.Open();
        using var cmd = conn.CreateCommand();
        cmd.CommandText = sql;
        cmd.CommandTimeout = 60;
        cmd.ExecuteNonQuery();
        conn.Close();
    }
}