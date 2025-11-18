using DataModel.Model;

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
        List<UserModel> users = UserInjector.Seed(ctx);
        ShippingAgentInjector.Seed(ctx);
        ShippingAgentRepresentativeInjector.Seed(ctx, users);
        PortAuthorityOfficerInjector.Seed(ctx, users);
        
        VesselTypeInjector.Seed(ctx);
        DockInjector.Seed(ctx);
        VesselInjector.Seed(ctx);
        StorageAreaInjector.Seed(ctx);
        VesselVisitNotificationInjector.Seed(ctx, users);
        QualificationInjector.Seed(ctx);
        PhysicalResourceInjector.Seed(ctx);
        StaffInjector.Seed(ctx);
    }

    private static void DropAllTables(string connectionString)
    {
        if (string.IsNullOrWhiteSpace(connectionString))
            throw new ArgumentException("Connection string is null or empty", nameof(connectionString));

        var sql = @"
        drop table if exists ""AccessLog"";

        drop table if exists ""ExternalIdentity"";

        drop table if exists ""Users"";

        drop table if exists physicalresource_qualifications;

        drop table if exists physical_resources;

        drop table if exists staff_qualifications;

        drop table if exists ""Qualification"";

        drop table if exists staff;

        drop table if exists dock_vesseltypes;

        drop table if exists ""Container"";

        drop table if exists storage_areas;

        drop table if exists ""CargoManifest"";

        drop table if exists manifest_crewmembers;

        drop table if exists ""CrewMember"";

        drop table if exists ""CrewManifest"";

        drop table if exists ""VesselVisitNotification"";

        drop table if exists ""PortAuthorityOfficer"";

        drop table if exists ""ShippingAgentRepresentative"";

        drop table if exists ""Vessel"";

        drop table if exists ""Dock"";

        drop table if exists ""ShippingAgent"";

        drop table if exists ""VesselType"";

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