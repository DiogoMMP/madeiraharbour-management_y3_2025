using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using DataModel.Repository;
using DataModel.Model;

/// <summary>
/// Bootstrapper console application to seed initial data into the database.
/// </summary>
internal static class Program
{
    /// <summary>
    /// Main entry point for the seeder application.
    /// </summary>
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

    /// <summary>
    /// Seeds initial data into the database if not already present.
    /// </summary>
    private static void SeedData(DatabaseContext ctx)
    {
        SeedDataVesselType(ctx);

        SeedDataDocks(ctx);

        SeedDataVessel(ctx);

        //SeedDataStorageAreas(ctx);

        //SeedDataShippingAgent(ctx);

        //SeedDataVesselVisitNotifications(ctx);

        //SeedDataStaffMembers(ctx);

        //SeedDataPhysicalResources(ctx);

        SeedDataQualifications(ctx);
    }

    /// <summary>
    /// Seeds initial VesselType data into the database.
    /// </summary>
    /// <param name="ctx">The database context.</param>
    private static void SeedDataVesselType(DatabaseContext ctx)
    {
        if (!ctx.VesselTypes.Any())
        {
            Console.WriteLine("\nSeeding VesselTypes...\n");

            var vt1 = new VesselTypeModel("Feeder", "Small container feeder", 1500, 10, 30, 5);
            Console.WriteLine("Created VesselType Feeder.");

            var vt2 = new VesselTypeModel("Panamax", "Panamax container vessel", 10000, 25, 50, 8);
            Console.WriteLine("Created VesselType Panamax.");

            var vt3 = new VesselTypeModel("Post-Panamax", "Post-Panamax container vessel", 18000, 30, 60, 10);
            Console.WriteLine("Created VesselType Post-Panamax.");

            ctx.VesselTypes.AddRange(vt1, vt2, vt3);
            ctx.SaveChanges();
        }
    }

    /// <summary>
    /// Seeds initial Dock data into the database.
    /// </summary>
    /// <param name="ctx">The database context.</param>
    /// <exception ="InvalidOperationException">Thrown if unable to create DockDataModel instance.</exception>
    private static void SeedDataDocks(DatabaseContext ctx)
    {
        if (!ctx.Docks.Any())
        {
            Console.WriteLine("\nSeeding Docks...\n");

            var vesselTypes = ctx.VesselTypes.ToList();

            var docksToAdd = new System.Collections.Generic.List<DockDataModel>();

            for (int i = 1; i <= 3; i++)
            {
                var dock = (DockDataModel?)Activator.CreateInstance(typeof(DockDataModel), true);
                if (dock == null)
                    throw new InvalidOperationException("Unable to create DockDataModel instance via Activator.");

                dock.DockId = $"D0000{i}";
                dock.DockName = $"Dock 0000{i}";
                dock.Location = $"Pier {i}";
                dock.Length = 200m + (i * 50); // 250, 300, 350 etc.
                dock.Depth = 8m + i; // 9,10,11 etc.
                dock.MaxDraft = dock.Depth - 1; // just example values

                // assign vessel types (for variety, assign all for the first dock, first N for others)
                if (vesselTypes.Any())
                {
                    if (i == 1)
                        dock.VesselTypes = new System.Collections.Generic.List<VesselTypeModel>(vesselTypes);
                    else
                        dock.VesselTypes = vesselTypes.Take(Math.Min(i, vesselTypes.Count)).ToList();
                }

                Console.WriteLine($"Created Dock {dock.DockName}.");

                docksToAdd.Add(dock);
            }

            ctx.Docks.AddRange(docksToAdd);
            ctx.SaveChanges();
        }
    }

    /// <summary>
    /// Seeds initial Vessel data into the database.
    /// </summary>
    /// <param name="ctx">The database context.</param>
    private static void SeedDataVessel(DatabaseContext ctx)
    {
        if (!ctx.Vessels.Any())
        {
            Console.WriteLine("\nSeeding Vessels...\n");

            // ensure we have vessel types and docks
            var vesselTypes = ctx.VesselTypes.ToList();
            var docks = ctx.Docks.ToList();

            if (!vesselTypes.Any() || !docks.Any())
            {
                Console.WriteLine("Cannot seed vessels: missing VesselTypes or Docks.");
                return;
            }

            // create up to 3 sample vessels, associating with existing types/docks
            var v1 = new VesselModel
            {
                IMO = GenerateImo(123456),
                VesselName = "Alpha Seeder",
                Size = 1200,
                VesselTypeId = vesselTypes[0].Id,
                DockId = docks[0].Id
            };
            Console.WriteLine("Created Vessel Alpha Seeder.");

            var v2 = new VesselModel
            {
                IMO = GenerateImo(234567),
                VesselName = "Beta Seeder",
                Size = 3000,
                VesselTypeId = vesselTypes.Count > 1 ? vesselTypes[1].Id : vesselTypes[0].Id,
                DockId = docks[0].Id
            };
            Console.WriteLine("Created Vessel Beta Seeder.");

            var v3 = new VesselModel
            {
                IMO = GenerateImo(345678),
                VesselName = "Gamma Seeder",
                Size = 8000,
                VesselTypeId = vesselTypes.Count > 2 ? vesselTypes[2].Id : vesselTypes[0].Id,
                DockId = docks.Count > 1 ? docks[1].Id : docks[0].Id
            };
            Console.WriteLine("Created Vessel Gamma Seeder.");

            ctx.Vessels.AddRange(v1, v2, v3);
            ctx.SaveChanges();
        }
    }

    /// <summary>
    /// Generates a valid IMO number from a 6-digit input.
    /// </summary>
    /// <param name="sixDigitNumber">A 6-digit integer.</param>
    /// <returns>A valid IMO number as a string.</returns>
    private static string GenerateImo(int sixDigitNumber)
    {
        // Ensure a 6-digit input (pad with zeros if necessary)
        var left = Math.Abs(sixDigitNumber) % 1000000;
        var digits = left.ToString().PadLeft(6, '0');
        int[] weights = { 7, 6, 5, 4, 3, 2 };
        int sum = 0;
        for (int i = 0; i < 6; i++)
        {
            sum += weights[i] * (digits[i] - '0');
        }

        int check = sum % 10;
        return digits + check.ToString();
    }

    /*
    private static void SeedDataStorageAreas(DatabaseContext ctx)
    {

    }
    */

    /*
    private static void SeedDataShippingAgent(DatabaseContext ctx)
    {

    }
    */

    /*
    private static void SeedDataVesselVisitNotifications(DatabaseContext ctx)
    {

    }
    */

    /*
    private static void SeedDataStaffMembers(DatabaseContext ctx)
    {

    }
    */

    /*
    private static void SeedDataPhysicalResources(DatabaseContext ctx)
    {

    }
    */

    /// <summary>
    /// Seeds initial Qualification data into the database.
    /// </summary>
    /// <param name="ctx">The database context.</param>
    private static void SeedDataQualifications(DatabaseContext ctx)
    {
        if (!ctx.Qualifications.Any())
        {
            Console.WriteLine("\nSeeding Qualifications...\n");

            var q1 = new QualificationDataModel { QualificationId = "Q-OP", QualificationName = "Operator" };
            Console.WriteLine("Created Qualification Operator.");

            var q2 = new QualificationDataModel { QualificationId = "Q-ENG", QualificationName = "Engineer" };
            Console.WriteLine("Created Qualification Engineer.");

            var q3 = new QualificationDataModel { QualificationId = "Q-MGR", QualificationName = "Manager" };
            Console.WriteLine("Created Qualification Manager.");

            ctx.Qualifications.AddRange(q1, q2, q3);
            ctx.SaveChanges();
        }
        else
        {
            Console.WriteLine("Qualifications already exist. Skipping qualifications seeding.");
        }
    }
}