using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using DataModel.Repository;
using DataModel.Model;
using Domain.Model.Shared;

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

        SeedDataShippingAgents(ctx);

        SeedDataVessel(ctx);

        SeedDataStorageAreas(ctx);
        
        SeedDataVesselVisitNotifications(ctx);
        
        SeedDataQualifications(ctx);

        SeedDataPhysicalResources(ctx);
        
        SeedDataStaffMembers(ctx);
        
    }

    private static void SeedDataPhysicalResources(DatabaseContext ctx)
    {
        if (ctx.PhysicalResources.Any())
        {
            Console.WriteLine("Physical resources already exist. Skipping physical resources seeding.");
            return;
        }

        Console.WriteLine("\nSeeding Physical Resources...\n");

        var docks = ctx.Docks.ToList();
        var storageAreas = ctx.StorageAreas.ToList();
        var qualifications = ctx.Qualifications.ToList();

        var pr1 = new PhysicalResourceModel
        {
            PhysicalResourceId = "CR-001",
            Description = "Ship-to-shore crane",
            ResourceType = 1,
            Status = 1,
            SetupSeconds = 300,
            CapacityKind = 1,
            ContainersPerHour = 30.0,
            AssignedDockName = docks.FirstOrDefault()?.DockName,
            AssignedDockId = docks.FirstOrDefault()?.Id,
            AssignedStorageAreaId = storageAreas.FirstOrDefault()?.Id,
            Qualifications = qualifications.Take(1).ToList(),
            CreatedAt = DateTime.UtcNow,
            UpdatedAt = DateTime.UtcNow
        };

        var pr2 = new PhysicalResourceModel
        {
            PhysicalResourceId = "TR-001",
            Description = "Yard truck",
            ResourceType = 2,
            Status = 1,
            SetupSeconds = 60,
            CapacityKind = 2,
            ContainersPerTrip = 2,
            AverageSpeedKmph = 25.0,
            AssignedDockName = docks.Count > 1 ? docks[1].DockName : docks.FirstOrDefault()?.DockName,
            AssignedDockId = docks.Count > 1 ? docks[1].Id : docks.FirstOrDefault()?.Id,
            AssignedStorageAreaId = storageAreas.Count > 1 ? storageAreas[1].Id : storageAreas.FirstOrDefault()?.Id,
            Qualifications = qualifications.Skip(1).Take(1).ToList(),
            CreatedAt = DateTime.UtcNow,
            UpdatedAt = DateTime.UtcNow
        };

        var pr3 = new PhysicalResourceModel
        {
            PhysicalResourceId = "GEN-001",
            Description = "Generic support equipment",
            ResourceType = 0,
            Status = 0,
            SetupSeconds = 0,
            CapacityKind = 0,
            GenericValue = 1,
            Qualifications = new System.Collections.Generic.List<QualificationDataModel>(qualifications),
            CreatedAt = DateTime.UtcNow,
            UpdatedAt = DateTime.UtcNow
        };

        ctx.PhysicalResources.AddRange(pr1, pr2, pr3);
        ctx.SaveChanges();
    }

    private static void SeedDataStorageAreas(DatabaseContext ctx)
    {
        if (ctx.StorageAreas.Any())
        {
            Console.WriteLine("Storage areas already exist. Skipping storage areas seeding.");
            return;
        }

        Console.WriteLine("\nSeeding Storage Areas...\n");

        var storage1 = new StorageAreaModel
        {
            StorageId = "SA00001",
            Ocuppancy = 0,
            StorageType = "Yard",
            Location = "North Yard",
            Rows = 10,
            Bays = 5,
            Tiers = 2,
            Capacity = 10 * 5 * 2,
            Distances = System.Text.Json.JsonSerializer.Serialize(new System.Collections.Generic.Dictionary<string, int>
            {
                { "Dock 00001", 150 },
                { "Dock 00002", 300 }
            })
        };

        var storage2 = new StorageAreaModel
        {
            StorageId = "SA00002",
            Ocuppancy = 0,
            StorageType = "Warehouse",
            Location = "South Yard",
            Rows = 5,
            Bays = 4,
            Tiers = 3,
            Capacity = 5 * 4 * 3,
            Distances = System.Text.Json.JsonSerializer.Serialize(new System.Collections.Generic.Dictionary<string, int>
            {
                { "Dock 00001", 200 },
                { "Dock 00003", 400 }
            })
        };

        ctx.StorageAreas.AddRange(storage1, storage2);
        ctx.SaveChanges();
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
/// Seeds initial Vessel data into the database, ensuring ShippingAgent is assigned.
/// </summary>
/// <param name="ctx">The database context.</param>
private static void SeedDataVessel(DatabaseContext ctx)
{
    if (!ctx.Vessels.Any())
    {
        Console.WriteLine("\nSeeding Vessels...\n");

        var vesselTypes = ctx.VesselTypes.ToList();
        var docks = ctx.Docks.ToList();
        var agents = ctx.ShippingAgents.ToList();

        if (!vesselTypes.Any() || !docks.Any() || !agents.Any())
        {
            Console.WriteLine("Cannot seed vessels: missing VesselTypes, Docks or ShippingAgents.");
            return;
        }

        var v1 = new VesselModel
        {
            IMO = GenerateImo(123456),
            VesselName = "Alpha Seeder",
            Size = 1200,
            VesselTypeId = vesselTypes[0].Id,
            DockId = docks[0].Id,
            ShippingAgent = agents[0],
            OwnerId = agents[0].Id
        };
        Console.WriteLine("Created Vessel Alpha Seeder.");

        var v2 = new VesselModel
        {
            IMO = GenerateImo(234567),
            VesselName = "Beta Seeder",
            Size = 3000,
            VesselTypeId = vesselTypes.Count > 1 ? vesselTypes[1].Id : vesselTypes[0].Id,
            DockId = docks[0].Id,
            ShippingAgent = agents[1],
            OwnerId = agents[1].Id
        };
        Console.WriteLine("Created Vessel Beta Seeder.");

        var v3 = new VesselModel
        {
            IMO = GenerateImo(345678),
            VesselName = "Gamma Seeder",
            Size = 8000,
            VesselTypeId = vesselTypes.Count > 2 ? vesselTypes[2].Id : vesselTypes[0].Id,
            DockId = docks.Count > 1 ? docks[1].Id : docks[0].Id,
            ShippingAgent = agents[2],
            OwnerId = agents[2].Id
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

    private static void SeedDataShippingAgents(DatabaseContext ctx)
    {
        if (!ctx.ShippingAgents.Any())
        {
            Console.WriteLine("\nSeeding Shipping Agents...\n");

            var agent1 = new ShippingAgentModel
            {
                ShippingAgentId = "SA001",
                Name = "Default Agent"
            };
            Console.WriteLine("Created Shipping Agent: Default Agent");

            var agent2 = new ShippingAgentModel
            {
                ShippingAgentId = "SA002",
                Name = "Another Agent"
            };
            Console.WriteLine("Created Shipping Agent: Another Agent");

            var agent3 = new ShippingAgentModel
            {
                ShippingAgentId = "SA003",
                Name = "Third Agent"
            };
            Console.WriteLine("Created Shipping Agent: Third Agent");

            ctx.ShippingAgents.AddRange(agent1, agent2, agent3);
            ctx.SaveChanges();
        }
    }

    private static void SeedDataStaffMembers(DatabaseContext ctx)
    {
        if (ctx.Staff.Any())
        {
            Console.WriteLine("Staff entries already exist. Skipping staff seeding.");
            return;
        }

        Console.WriteLine("\nSeeding Staff Members...\n");

        // Load available qualifications and physical resources (if any)
        var qualifications = ctx.Qualifications.ToList();
        var physicalResources = ctx.PhysicalResources.ToList();

        var staffToAdd = new System.Collections.Generic.List<StaffModel>();

        // Staff 1: has one qualification and assigned physical resource if available
        var s1 = new StaffModel();
        s1.StaffId = "238520536";
        s1.Name = "John Smith";
        s1.Email = "john.smith@example.com";
        s1.PhoneNumber = "+351912345678";
        s1.Status = "Available";
        if (qualifications.Any())
            s1.Qualifications.Add(qualifications.First());
        if (physicalResources.Any())
            s1.AssignedPhysicalResourceId = physicalResources.First().PhysicalResourceId;
        staffToAdd.Add(s1);
        Console.WriteLine("Created Staff STF001 John Smith.");

        // Staff 2: two qualifications
        var s2 = new StaffModel();
        s2.StaffId = "233808299";
        s2.Name = "Maria Garcia";
        s2.Email = "maria.garcia@example.com";
        s2.PhoneNumber = "+351934567890";
        s2.Status = "Available";
        if (qualifications.Count >= 2)
        {
            s2.Qualifications.Add(qualifications[0]);
            s2.Qualifications.Add(qualifications[1]);
        }
        else if (qualifications.Any())
        {
            s2.Qualifications.Add(qualifications.First());
        }
        staffToAdd.Add(s2);
        Console.WriteLine("Created Staff STF002 Maria Garcia.");

        // Staff 3: no qualifications, set as Unavailable
        var s3 = new StaffModel();
        s3.StaffId = "217733530";
        s3.Name = "Alex Johnson";
        s3.Email = "alex.johnson@example.com";
        s3.PhoneNumber = "+351911223344";
        s3.Status = "Unavailable";
        staffToAdd.Add(s3);
        Console.WriteLine("Created Staff STF003 Alex Johnson.");
        Console.WriteLine("Created Staff STF003 Alex Johnson.");

        ctx.Staff.AddRange(staffToAdd);
        ctx.SaveChanges();
    }

    /// <summary>
    /// Seeds initial Qualification data into the database.
    /// </summary>
    /// <param name="ctx">The database context.</param>
    private static void SeedDataQualifications(DatabaseContext ctx)
    {
        if (!ctx.Qualifications.Any())
        {
            Console.WriteLine("\nSeeding Qualifications...\n");

            var q1 = new QualificationDataModel { QualificationId = "QP1", QualificationName = "Operator one" };
            Console.WriteLine("Created Qualification Operator.");

            var q2 = new QualificationDataModel { QualificationId = "QENG1", QualificationName = "Engineer one" };
            Console.WriteLine("Created Qualification Engineer.");

            var q3 = new QualificationDataModel { QualificationId = "QMGR1", QualificationName = "Manager one" };
            Console.WriteLine("Created Qualification Manager.");

            ctx.Qualifications.AddRange(q1, q2, q3);
            ctx.SaveChanges();
        }
        else
        {
            Console.WriteLine("Qualifications already exist. Skipping qualifications seeding.");
        }
    }

    /// <summary>
    /// Seeds initial Vessel Visit Notification data into the database.
    /// Creates a small, valid sample VVN referring to existing Vessel/Dock entries.
    /// Uses Activator.CreateInstance to construct models that expose protected parameterless actors.
    /// </summary>
    /// <param name="ctx">The database context.</param>
    private static void SeedDataVesselVisitNotifications(DatabaseContext ctx)
    {
        var set = ctx.Set<VesselVisitNotificationModel>();
        if (set.Any())
        {
            Console.WriteLine("VesselVisitNotifications already exist. Skipping VVN seeding.");
            return;
        }

        Console.WriteLine("\nSeeding VesselVisitNotifications...\n");

        var vessels = ctx.Vessels.ToList();
        var docks = ctx.Docks.ToList();

        if (!vessels.Any())
        {
            Console.WriteLine("Cannot seed VVN: no vessels present.");
            return;
        }

        // compute base counts for business ids in the expected format YYYY-PORT-###### (APRAM used)
        int existingCount = set.Count();
        int year = DateTime.Today.Year;

        // --- VVN 1 ---
        string vvnId1 = $"{year}-APRAM-{(existingCount + 1):D6}";

        var vvn1 = (VesselVisitNotificationModel?)Activator.CreateInstance(typeof(VesselVisitNotificationModel), true);

        var dateArrival1 = (DateModel?)Activator.CreateInstance(typeof(DateModel), true);
        dateArrival1!.Day = DateTime.Today.Day;
        dateArrival1.Month = DateTime.Today.Month;
        dateArrival1.Year = DateTime.Today.Year;

        var dateDeparture1 = (DateModel?)Activator.CreateInstance(typeof(DateModel), true);
        var dep1 = DateTime.Today.AddDays(3);
        dateDeparture1!.Day = dep1.Day;
        dateDeparture1.Month = dep1.Month;
        dateDeparture1.Year = dep1.Year;

        var crewManifest1 = (CrewManifestModel?)Activator.CreateInstance(typeof(CrewManifestModel), true);
        crewManifest1!.CrewMembers = new System.Collections.Generic.List<CrewMemberModel>();

        var crewMember1 = (CrewMemberModel?)Activator.CreateInstance(typeof(CrewMemberModel), true);
        crewMember1!.CitizenId = "12345678";
        crewMember1.NationalityCode = "PT";
        crewMember1.NationalityName = "Portugal";
        crewMember1.Name = "John Doe";
        crewManifest1.CrewMembers.Add(crewMember1);

        var cargoManifest1 = (CargoManifestModel?)Activator.CreateInstance(typeof(CargoManifestModel), true);
        cargoManifest1!.Loading = true;
        cargoManifest1.Unloading = false;
        cargoManifest1.Containers = new System.Collections.Generic.List<ContainerModel>();

        var container1 = (ContainerModel?)Activator.CreateInstance(typeof(ContainerModel), true);
        container1!.ContainerId = "CSQU3054383";
        container1.CargoTeu = 1m;
        container1.CargoType = "General";
        container1.Description = "Sample container 1";
        container1.Row = 1;
        container1.Bay = 1;
        container1.Tier = 1;
        container1.SizeTeu = 1;
        cargoManifest1.Containers.Add(container1);

        var portOfficer1 = (PortAuthorityOfficerModel?)Activator.CreateInstance(typeof(PortAuthorityOfficerModel), true);
        portOfficer1!.PortAuthorityOfficerId = "PAO001";

        var shippingAgent1 = (ShippingAgentModel?)Activator.CreateInstance(typeof(ShippingAgentModel), true);
        shippingAgent1!.ShippingAgentId = "SA001";
        shippingAgent1.Name = "Default Agent";

        var representative1 = (ShippingAgentRepresentativeModel?)Activator.CreateInstance(typeof(ShippingAgentRepresentativeModel), true);
        representative1!.ShippingAgentRepresentativeId = "REP001";
        representative1.Name = "Agent Rep";
        representative1.ShippingAgent = shippingAgent1;

        var vessel1 = vessels.First();

        vvn1!.VesselVisitNotificationId = vvnId1;
        vvn1.VVNStatus = "Submitted";
        vvn1.CrewManifest = crewManifest1;
        vvn1.DateArrival = dateArrival1;
        vvn1.DateDeparture = dateDeparture1;
        vvn1.Reason = null;
        vvn1.Decisions = new System.Collections.Generic.List<string>();
        vvn1.CargoManifest = cargoManifest1;
        vvn1.PortAuthorityOfficer = portOfficer1;
        vvn1.Vessel = vessel1;
        vvn1.ShippingAgentRepresentative = representative1;
        vvn1.AssignedDock = docks.FirstOrDefault();
        
        Console.WriteLine("Created Vessel Visit Notification 1.");

        // --- VVN 2 ---
        string vvnId2 = $"{year}-APRAM-{(existingCount + 2):D6}";

        var vvn2 = (VesselVisitNotificationModel?)Activator.CreateInstance(typeof(VesselVisitNotificationModel), true);

        var dateArrival2 = (DateModel?)Activator.CreateInstance(typeof(DateModel), true);
        dateArrival2!.Day = DateTime.Today.AddDays(5).Day;
        dateArrival2.Month = DateTime.Today.AddDays(5).Month;
        dateArrival2.Year = DateTime.Today.AddDays(5).Year;

        var dateDeparture2 = (DateModel?)Activator.CreateInstance(typeof(DateModel), true);
        var dep2 = DateTime.Today.AddDays(8);
        dateDeparture2!.Day = dep2.Day;
        dateDeparture2.Month = dep2.Month;
        dateDeparture2.Year = dep2.Year;

        var crewManifest2 = (CrewManifestModel?)Activator.CreateInstance(typeof(CrewManifestModel), true);
        crewManifest2!.CrewMembers = new System.Collections.Generic.List<CrewMemberModel>();

        var crewMember2 = (CrewMemberModel?)Activator.CreateInstance(typeof(CrewMemberModel), true);
        crewMember2!.CitizenId = "25436875";
        crewMember2.NationalityCode = "ES";
        crewMember2.NationalityName = "Spain";
        crewMember2.Name = "Alice Smith";
        crewManifest2.CrewMembers.Add(crewMember2);

        var cargoManifest2 = (CargoManifestModel?)Activator.CreateInstance(typeof(CargoManifestModel), true);
        cargoManifest2!.Loading = false;
        cargoManifest2.Unloading = true;
        cargoManifest2.Containers = new System.Collections.Generic.List<ContainerModel>();

        var container2 = (ContainerModel?)Activator.CreateInstance(typeof(ContainerModel), true);
        container2!.ContainerId = "MSKU3881447";
        container2.CargoTeu = 2m;
        container2.CargoType = "Reefer";
        container2.Description = "Sample container 2";
        container2.Row = 2;
        container2.Bay = 2;
        container2.Tier = 1;
        container2.SizeTeu = 2;
        cargoManifest2.Containers.Add(container2);

        var portOfficer2 = (PortAuthorityOfficerModel?)Activator.CreateInstance(typeof(PortAuthorityOfficerModel), true);
        portOfficer2!.PortAuthorityOfficerId = "PAO002";

        var shippingAgent2 = (ShippingAgentModel?)Activator.CreateInstance(typeof(ShippingAgentModel), true);
        shippingAgent2!.ShippingAgentId = "SA002";
        shippingAgent2.Name = "Another Agent";

        var representative2 = (ShippingAgentRepresentativeModel?)Activator.CreateInstance(typeof(ShippingAgentRepresentativeModel), true);
        representative2!.ShippingAgentRepresentativeId = "REP002";
        representative2.Name = "Agent Repr";
        representative2.ShippingAgent = shippingAgent2;

        var vessel2 = vessels.Count > 1 ? vessels[1] : vessel1;

        vvn2!.VesselVisitNotificationId = vvnId2;
        vvn2.VVNStatus = "Submitted";
        vvn2.CrewManifest = crewManifest2;
        vvn2.DateArrival = dateArrival2;
        vvn2.DateDeparture = dateDeparture2;
        vvn2.Reason = null;
        vvn2.Decisions = new System.Collections.Generic.List<string>();
        vvn2.CargoManifest = cargoManifest2;
        vvn2.PortAuthorityOfficer = portOfficer2;
        vvn2.Vessel = vessel2;
        vvn2.ShippingAgentRepresentative = representative2;
        vvn2.AssignedDock = docks.Count > 1 ? docks[1] : docks.FirstOrDefault();
        
        Console.WriteLine("Created Vessel Visit Notification 2.");

        set.AddRange(vvn1, vvn2);
        ctx.SaveChanges();
    }
}