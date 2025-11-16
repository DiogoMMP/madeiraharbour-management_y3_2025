namespace Bootstrap.Seeder.DataInject;

using System;
using System.Linq;
using DataModel.Model;
using DataModel.Repository;
using Domain.Model.VesselVisitNotification.ValueObjects;
using Domain.Model.PortAuthorityOfficer.ValueObjects;

public static class VesselVisitNotificationInjector
{
    public static void Seed(DatabaseContext ctx)
    {
        var set = ctx.Set<VesselVisitNotificationModel>();
        if (set.Any())
            return;

        Console.WriteLine("\nSeeding VesselVisitNotifications...\n");

        var vessels = ctx.Vessels.ToList();
        var docks = ctx.Docks.ToList();

        // ensure docks exist (the dedicated injector may not have been run yet)
        if (!docks.Any())
        {
            DockInjector.Seed(ctx);
            docks = ctx.Docks.ToList();
        }

        // ensure shipping agents & reps exist (the dedicated injector should have run before)
        if (!ctx.ShippingAgentRepresentatives.Any())
        {
            ShippingAgentRepresentativeInjector.Seed(ctx);
        }

        // prefer explicit representatives REP001 / REP002 / REP003
        var rep1 = ctx.ShippingAgentRepresentatives.FirstOrDefault(r => r.ShippingAgentRepresentativeId == "REP001");
        var rep2 = ctx.ShippingAgentRepresentatives.FirstOrDefault(r => r.ShippingAgentRepresentativeId == "REP002");
        var rep3 = ctx.ShippingAgentRepresentatives.FirstOrDefault(r => r.ShippingAgentRepresentativeId == "REP003");

        if (rep1 == null || rep2 == null || rep3 == null)
        {
            Console.WriteLine("Required shipping agent representatives REP001/REP002/REP003 not present even after seeding. Aborting VVN seeding.");
            return;
        }

        if (!vessels.Any())
        {
            Console.WriteLine("Cannot seed VVN: no vessels present.");
            return;
        }

        int existingCount = set.Count();
        int year = DateTime.Today.Year;

        // --- VVN A: InProgress (draft) ---
        string vvnIdA = $"{year}-APRAM-{(existingCount + 1):D6}";
        var vvnA = (VesselVisitNotificationModel?)Activator.CreateInstance(typeof(VesselVisitNotificationModel), true);

        var dateArrivalA = (DateModel?)Activator.CreateInstance(typeof(DateModel), true);
        dateArrivalA!.Day = DateTime.Today.Day;
        dateArrivalA.Month = DateTime.Today.Month;
        dateArrivalA.Year = DateTime.Today.Year;

        var dateDepartureA = (DateModel?)Activator.CreateInstance(typeof(DateModel), true);
        var depA = DateTime.Today.AddDays(3);
        dateDepartureA!.Day = depA.Day;
        dateDepartureA.Month = depA.Month;
        dateDepartureA.Year = depA.Year;

        var crewManifestA = (CrewManifestModel?)Activator.CreateInstance(typeof(CrewManifestModel), true);
        crewManifestA!.CrewMembers = new List<CrewMemberModel>();
        var cmA = (CrewMemberModel?)Activator.CreateInstance(typeof(CrewMemberModel), true);
        cmA!.CitizenId = "10000001";
        cmA.NationalityCode = "PT";
        cmA.NationalityName = "Portugal";
        cmA.Name = "Draft Crew";
        crewManifestA.CrewMembers.Add(cmA);

        var cargoManifestA = (CargoManifestModel?)Activator.CreateInstance(typeof(CargoManifestModel), true);
        cargoManifestA!.Loading = true;
        cargoManifestA.Unloading = false;
        cargoManifestA.Containers = new List<ContainerModel>();
        var containerA = (ContainerModel?)Activator.CreateInstance(typeof(ContainerModel), true);
        containerA!.ContainerId = "MSKU3881447";
        containerA.CargoTeu = 1m;
        containerA.CargoType = "General";
        containerA.Description = "Draft container";
        containerA.Row = 1; containerA.Bay = 1; containerA.Tier = 1; containerA.SizeTeu = 1;
        cargoManifestA.Containers.Add(containerA);

        // Lookup representative REP001 (created by the representative injector)
        var repA = rep1;

        var vesselA = vessels.First();

        vvnA!.VesselVisitNotificationId = vvnIdA;
        vvnA.VVNStatus = VVNStatus.InProgress.ToString();
        vvnA.CrewManifest = crewManifestA;
        vvnA.DateArrival = dateArrivalA;
        vvnA.DateDeparture = dateDepartureA;
        vvnA.Reason = null;
        vvnA.Decisions = new List<string>();
        vvnA.CargoManifest = cargoManifestA;
        vvnA.PortAuthorityOfficer = null; // not assigned yet
        vvnA.Vessel = vesselA;
        vvnA.ShippingAgentRepresentative = repA;
        vvnA.AssignedDock = null;

        // --- VVN B: Submitted (creation-only fields only) ---
        string vvnIdB = $"{year}-APRAM-{(existingCount + 2):D6}";
        var vvnB = (VesselVisitNotificationModel?)Activator.CreateInstance(typeof(VesselVisitNotificationModel), true);

        var dateArrivalB = (DateModel?)Activator.CreateInstance(typeof(DateModel), true);
        dateArrivalB!.Day = DateTime.Today.AddDays(5).Day;
        dateArrivalB.Month = DateTime.Today.AddDays(5).Month;
        dateArrivalB.Year = DateTime.Today.AddDays(5).Year;

        var dateDepartureB = (DateModel?)Activator.CreateInstance(typeof(DateModel), true);
        var depB = DateTime.Today.AddDays(8);
        dateDepartureB!.Day = depB.Day;
        dateDepartureB.Month = depB.Month;
        dateDepartureB.Year = depB.Year;

        var crewManifestB = (CrewManifestModel?)Activator.CreateInstance(typeof(CrewManifestModel), true);
        crewManifestB!.CrewMembers = new List<CrewMemberModel>();
        var cmB = (CrewMemberModel?)Activator.CreateInstance(typeof(CrewMemberModel), true);
        cmB!.CitizenId = "20000002";
        cmB.NationalityCode = "ES";
        cmB.NationalityName = "Spain";
        cmB.Name = "Submitted Crew";
        crewManifestB.CrewMembers.Add(cmB);

        var cargoManifestB = (CargoManifestModel?)Activator.CreateInstance(typeof(CargoManifestModel), true);
        cargoManifestB!.Loading = false;
        cargoManifestB.Unloading = true;
        cargoManifestB.Containers = new List<ContainerModel>();
        var containerB = (ContainerModel?)Activator.CreateInstance(typeof(ContainerModel), true);
        containerB!.ContainerId = "CMAU1234564";
        containerB.CargoTeu = 2m;
        containerB.CargoType = "Reefer";
        containerB.Description = "Submitted container";
        containerB.Row = 2; containerB.Bay = 2; containerB.Tier = 1; containerB.SizeTeu = 2;
        cargoManifestB.Containers.Add(containerB);

        var repB = rep2;

        var vesselB = vessels.Count > 1 ? vessels[1] : vessels.First();

        vvnB!.VesselVisitNotificationId = vvnIdB;
        vvnB.VVNStatus = VVNStatus.Submitted.ToString();
        vvnB.CrewManifest = crewManifestB;
        vvnB.DateArrival = dateArrivalB;
        vvnB.DateDeparture = dateDepartureB;
        vvnB.Reason = null;
        vvnB.Decisions = new List<string>();
        vvnB.CargoManifest = cargoManifestB;
        vvnB.PortAuthorityOfficer = null; // remains unassigned until review
        vvnB.Vessel = vesselB;
        vvnB.ShippingAgentRepresentative = repB;
        vvnB.AssignedDock = null;

        // add to context and save
        set.AddRange(vvnA, vvnB);

        // --- Additional VVNs requested by user ---
        // Prepare some shared helpers
        var repFallback = rep3;
        var vesselFirst = vessels.First();
        var vesselSecond = vessels.Count > 1 ? vessels[1] : vesselFirst;
        var dockFirst = docks.FirstOrDefault();

        // --- VVN C: Approved with history (rejected then approved) ---
        string vvnIdC = $"{year}-APRAM-{(existingCount + 3):D6}";
        var vvnC = (VesselVisitNotificationModel?)Activator.CreateInstance(typeof(VesselVisitNotificationModel), true);

        var dateArrivalC = (DateModel?)Activator.CreateInstance(typeof(DateModel), true);
        dateArrivalC!.Day = DateTime.Today.AddDays(-5).Day;
        dateArrivalC.Month = DateTime.Today.AddDays(-5).Month;
        dateArrivalC.Year = DateTime.Today.AddDays(-5).Year;

        var dateDepartureC = (DateModel?)Activator.CreateInstance(typeof(DateModel), true);
        var depC = DateTime.Today.AddDays(-2);
        dateDepartureC!.Day = depC.Day;
        dateDepartureC.Month = depC.Month;
        dateDepartureC.Year = depC.Year;

        var crewManifestC = (CrewManifestModel?)Activator.CreateInstance(typeof(CrewManifestModel), true);
        crewManifestC!.CrewMembers = new List<CrewMemberModel>();
        var cmC = (CrewMemberModel?)Activator.CreateInstance(typeof(CrewMemberModel), true);
        cmC!.CitizenId = "30000003";
        cmC.NationalityCode = "IT";
        cmC.NationalityName = "Italy";
        cmC.Name = "Historic Crew";
        crewManifestC.CrewMembers.Add(cmC);

        var cargoManifestC = (CargoManifestModel?)Activator.CreateInstance(typeof(CargoManifestModel), true);
        cargoManifestC!.Loading = false;
        cargoManifestC.Unloading = true;
        cargoManifestC.Containers = new List<ContainerModel>();
        var containerC = (ContainerModel?)Activator.CreateInstance(typeof(ContainerModel), true);
        containerC!.ContainerId = "TGHU9101257";
        containerC.CargoTeu = 1m;
        containerC.CargoType = "General";
        containerC.Description = "Approved with history container";
        containerC.Row = 1; containerC.Bay = 1; containerC.Tier = 1; containerC.SizeTeu = 1;
        cargoManifestC.Containers.Add(containerC);

        // ensure PortAuthorityOfficers exist and look them up
        if (!ctx.PortAuthorityOfficers.Any())
        {
            PortAuthorityOfficerInjector.Seed(ctx);
        }

        var paoC = ctx.PortAuthorityOfficers.FirstOrDefault(p => p.PortAuthorityOfficerId == "PAO201");
        if (paoC == null)
        {
            Console.WriteLine("PAO201 not found after seeding. Aborting VVN seeding.");
            return;
        }

        // decisions: first rejected by another officer, then approved by paoC
        var rejectedDecisionC = new Decision(new PortAuthorityOfficerId("PAO202"), DateTimeOffset.UtcNow.AddDays(-3), VVNStatus.Rejected, new Reason("Initial safety concerns"));
        var approvedDecisionC = new Decision(new PortAuthorityOfficerId(paoC.PortAuthorityOfficerId), DateTimeOffset.UtcNow.AddDays(-1), VVNStatus.Approved, new Reason("Issues resolved"));

        vvnC!.VesselVisitNotificationId = vvnIdC;
        vvnC.VVNStatus = VVNStatus.Approved.ToString();
        vvnC.CrewManifest = crewManifestC;
        vvnC.DateArrival = dateArrivalC;
        vvnC.DateDeparture = dateDepartureC;
        vvnC.Reason = "Approved after mitigation";
        vvnC.Decisions = new List<string>() { rejectedDecisionC.ToString(), approvedDecisionC.ToString() };
        vvnC.CargoManifest = cargoManifestC;
        vvnC.PortAuthorityOfficer = paoC; // officer present
        vvnC.Vessel = vesselSecond;
        vvnC.ShippingAgentRepresentative = repFallback;
        vvnC.AssignedDock = dockFirst; // only assign dock when approved
        // When approved, also set vessel's current dock to the same dock
        if (dockFirst != null)
        {
            vesselSecond.Dock = dockFirst;
            vesselSecond.DockId = dockFirst.Id;
        }

        // --- VVN D: Refused (single refused decision) ---
        string vvnIdD = $"{year}-APRAM-{(existingCount + 4):D6}";
        var vvnD = (VesselVisitNotificationModel?)Activator.CreateInstance(typeof(VesselVisitNotificationModel), true);

        var dateArrivalD = (DateModel?)Activator.CreateInstance(typeof(DateModel), true);
        dateArrivalD!.Day = DateTime.Today.AddDays(-4).Day;
        dateArrivalD.Month = DateTime.Today.AddDays(-4).Month;
        dateArrivalD.Year = DateTime.Today.AddDays(-4).Year;

        var dateDepartureD = (DateModel?)Activator.CreateInstance(typeof(DateModel), true);
        var depD = DateTime.Today.AddDays(-1);
        dateDepartureD!.Day = depD.Day;
        dateDepartureD.Month = depD.Month;
        dateDepartureD.Year = depD.Year;

        var crewManifestD = (CrewManifestModel?)Activator.CreateInstance(typeof(CrewManifestModel), true);
        crewManifestD!.CrewMembers = new List<CrewMemberModel>();
        var cmD = (CrewMemberModel?)Activator.CreateInstance(typeof(CrewMemberModel), true);
        cmD!.CitizenId = "40000004";
        cmD.NationalityCode = "FR";
        cmD.NationalityName = "France";
        cmD.Name = "Refused Crew";
        crewManifestD.CrewMembers.Add(cmD);

        var cargoManifestD = (CargoManifestModel?)Activator.CreateInstance(typeof(CargoManifestModel), true);
        cargoManifestD!.Loading = false;
        cargoManifestD.Unloading = true;
        cargoManifestD.Containers = new List<ContainerModel>();
        var containerD = (ContainerModel?)Activator.CreateInstance(typeof(ContainerModel), true);
        containerD!.ContainerId = "TRIU2028458";
        containerD.CargoTeu = 1m;
        containerD.CargoType = "General";
        containerD.Description = "Refused container";
        containerD.Row = 1; containerD.Bay = 2; containerD.Tier = 1; containerD.SizeTeu = 1;
        cargoManifestD.Containers.Add(containerD);

        var paoD = ctx.PortAuthorityOfficers.FirstOrDefault(p => p.PortAuthorityOfficerId == "PAO301");
        if (paoD == null)
        {
            Console.WriteLine("PAO301 not found after seeding. Aborting VVN seeding.");
            return;
        }

        var refusedDecision = new Decision(new PortAuthorityOfficerId(paoD.PortAuthorityOfficerId), DateTimeOffset.UtcNow, VVNStatus.Rejected, new Reason("Non-compliant documentation"));

        vvnD!.VesselVisitNotificationId = vvnIdD;
        vvnD.VVNStatus = VVNStatus.Rejected.ToString();
        vvnD.CrewManifest = crewManifestD;
        vvnD.DateArrival = dateArrivalD;
        vvnD.DateDeparture = dateDepartureD;
        vvnD.Reason = "Refused due to documentation";
        vvnD.Decisions = new List<string>() { refusedDecision.ToString() };
        vvnD.CargoManifest = cargoManifestD;
        vvnD.PortAuthorityOfficer = paoD; // officer present even when refused
        vvnD.Vessel = vesselFirst;
        vvnD.ShippingAgentRepresentative = repFallback;

        // --- VVN E: Approved without history ---
        string vvnIdE = $"{year}-APRAM-{(existingCount + 5):D6}";
        var vvnE = (VesselVisitNotificationModel?)Activator.CreateInstance(typeof(VesselVisitNotificationModel), true);

        var dateArrivalE = (DateModel?)Activator.CreateInstance(typeof(DateModel), true);
        dateArrivalE!.Day = DateTime.Today.AddDays(1).Day;
        dateArrivalE.Month = DateTime.Today.AddDays(1).Month;
        dateArrivalE.Year = DateTime.Today.AddDays(1).Year;

        var dateDepartureE = (DateModel?)Activator.CreateInstance(typeof(DateModel), true);
        var depE = DateTime.Today.AddDays(3);
        dateDepartureE!.Day = depE.Day;
        dateDepartureE.Month = depE.Month;
        dateDepartureE.Year = depE.Year;

        var crewManifestE = (CrewManifestModel?)Activator.CreateInstance(typeof(CrewManifestModel), true);
        crewManifestE!.CrewMembers = new List<CrewMemberModel>();
        var cmE = (CrewMemberModel?)Activator.CreateInstance(typeof(CrewMemberModel), true);
        cmE!.CitizenId = "50000005";
        cmE.NationalityCode = "NO";
        cmE.NationalityName = "Norway";
        cmE.Name = "Simple Approved";
        crewManifestE.CrewMembers.Add(cmE);

        var cargoManifestE = (CargoManifestModel?)Activator.CreateInstance(typeof(CargoManifestModel), true);
        cargoManifestE!.Loading = true;
        cargoManifestE.Unloading = false;
        cargoManifestE.Containers = new List<ContainerModel>();
        var containerE = (ContainerModel?)Activator.CreateInstance(typeof(ContainerModel), true);
        containerE!.ContainerId = "HLXU8003456";
        containerE.CargoTeu = 2m;
        containerE.CargoType = "General";
        containerE.Description = "Approved no history container";
        containerE.Row = 2; containerE.Bay = 3; containerE.Tier = 1; containerE.SizeTeu = 2;
        cargoManifestE.Containers.Add(containerE);

        var paoE = ctx.PortAuthorityOfficers.FirstOrDefault(p => p.PortAuthorityOfficerId == "PAO401");
        if (paoE == null)
        {
            Console.WriteLine("PAO401 not found after seeding. Aborting VVN seeding.");
            return;
        }

        var approvedDecisionE = new Decision(new PortAuthorityOfficerId(paoE.PortAuthorityOfficerId), DateTimeOffset.UtcNow, VVNStatus.Approved, new Reason("Straight approval"));

        vvnE!.VesselVisitNotificationId = vvnIdE;
        vvnE.VVNStatus = VVNStatus.Approved.ToString();
        vvnE.CrewManifest = crewManifestE;
        vvnE.DateArrival = dateArrivalE;
        vvnE.DateDeparture = dateDepartureE;
        vvnE.Reason = null;
        vvnE.Decisions = new List<string>() { approvedDecisionE.ToString() };
        vvnE.CargoManifest = cargoManifestE;
        vvnE.PortAuthorityOfficer = paoE;
        vvnE.Vessel = vesselSecond;
        vvnE.ShippingAgentRepresentative = repFallback;
        vvnE.AssignedDock = dockFirst; // assign dock when approved
        // When approved, also set vessel's current dock to the same dock
        if (dockFirst != null)
        {
            vesselSecond.Dock = dockFirst;
            vesselSecond.DockId = dockFirst.Id;
        }

        // add the new VVNs and save
        set.AddRange(vvnC, vvnD, vvnE);
        ctx.SaveChanges();
    }
}
