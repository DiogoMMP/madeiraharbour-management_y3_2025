namespace Bootstrap.Seeder.DataInject;

using System;
using System.Linq;
using DataModel.Model;
using DataModel.Repository;
using Domain.Model.VesselVisitNotification.ValueObjects;
using Domain.Model.PortAuthorityOfficer.ValueObjects;

public static class VesselVisitNotificationInjector
{
    public static void Seed(DatabaseContext ctx, List<UserModel> users)
    {
        var set = ctx.Set<VesselVisitNotificationModel>();
        if (set.Any())
            return;

        Console.WriteLine("\nSeeding VesselVisitNotifications...\n");

        var vessels = ctx.Vessels.ToList();
        var docks = ctx.Docks.ToList();
        
        var reps = ctx.ShippingAgentRepresentatives.ToList();
        if (!reps.Any())
        {
            Console.WriteLine("Cannot seed VVN: no shipping agent representatives present.");
            return;
        }
        var rep = reps[0];
        
        var pas = ctx.PortAuthorityOfficers.ToList();
        if (!pas.Any())
        {
            Console.WriteLine("Cannot seed VVN: no port authority officers present.");
            return;
        }
        var pa = pas[0];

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
        containerA!.ContainerId = GenerateIso6346ContainerId("MSKU", existingCount + 1);
        containerA.CargoTeu = 1m;
        containerA.CargoType = "General";
        containerA.Description = "Draft container";
        containerA.Row = 1; containerA.Bay = 1; containerA.Tier = 1; containerA.SizeTeu = 1;
        cargoManifestA.Containers.Add(containerA);
        
        var repA = rep;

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
        containerB!.ContainerId = GenerateIso6346ContainerId("CMAU", existingCount + 2);
        containerB.CargoTeu = 2m;
        containerB.CargoType = "Reefer";
        containerB.Description = "Submitted container";
        containerB.Row = 2; containerB.Bay = 2; containerB.Tier = 1; containerB.SizeTeu = 2;
        cargoManifestB.Containers.Add(containerB);

        var repB = rep;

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
        var repFallback = rep;
        var vesselFirst = vessels.First();
        var vesselSecond = vessels.Count > 1 ? vessels[1] : vesselFirst;
        var dockFirst = docks.FirstOrDefault();
        // Locate second dock (dock index 1) - used for batch VVNs that should be at dock 2
        var dockSecond = docks.Count > 1 ? docks[1] : dockFirst;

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
        containerC!.ContainerId = GenerateIso6346ContainerId("TGHU", existingCount + 3);
        containerC.CargoTeu = 1m;
        containerC.CargoType = "General";
        containerC.Description = "Approved with history container";
        containerC.Row = 1; containerC.Bay = 1; containerC.Tier = 1; containerC.SizeTeu = 1;
        cargoManifestC.Containers.Add(containerC);

        var paoC = pa;

        // decisions
        var rejectedDecisionC = new Decision(new PortAuthorityOfficerId(pa.PortAuthorityOfficerId), DateTimeOffset.UtcNow.AddDays(-3), VVNStatus.Rejected, new Reason("Initial safety concerns"));
        var approvedDecisionC = new Decision(new PortAuthorityOfficerId(paoC.PortAuthorityOfficerId), DateTimeOffset.UtcNow.AddDays(-1), VVNStatus.Approved, new Reason("Issues resolved"));

        vvnC!.VesselVisitNotificationId = vvnIdC;
        vvnC.VVNStatus = VVNStatus.Approved.ToString();
        vvnC.CrewManifest = crewManifestC;
        vvnC.DateArrival = dateArrivalC;
        vvnC.DateDeparture = dateDepartureC;
        vvnC.Reason = "Approved after mitigation";
        vvnC.Decisions = new List<string>() { rejectedDecisionC.ToString(), approvedDecisionC.ToString() };
        vvnC.CargoManifest = cargoManifestC;
        vvnC.PortAuthorityOfficer = pa; // officer present
        vvnC.Vessel = vesselSecond;
        vvnC.ShippingAgentRepresentative = rep;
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
        containerD!.ContainerId = GenerateIso6346ContainerId("TRIU", existingCount + 4);
        containerD.CargoTeu = 1m;
        containerD.CargoType = "General";
        containerD.Description = "Refused container";
        containerD.Row = 1; containerD.Bay = 2; containerD.Tier = 1; containerD.SizeTeu = 1;
        cargoManifestD.Containers.Add(containerD);

        var paoD = pa;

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
        containerE!.ContainerId = GenerateIso6346ContainerId("HLXU", existingCount + 5);
        containerE.CargoTeu = 2m;
        containerE.CargoType = "General";
        containerE.Description = "Approved no history container";
        containerE.Row = 2; containerE.Bay = 3; containerE.Tier = 1; containerE.SizeTeu = 2;
        cargoManifestE.Containers.Add(containerE);

        var paoE = pa;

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

        // --- New block: create 10 Approved VVNs (5 on day1, 5 on day2) ---
        // Ensure we have enough vessels; use available vessels and wrap if necessary
        var totalExisting = set.Count();
        var startIndex = totalExisting + 1;

        var day1 = DateTime.Today.AddDays(15);
        var day2 = DateTime.Today.AddDays(16);

        // base manifests reused for each VVN
        var commonCrew = (CrewManifestModel?)Activator.CreateInstance(typeof(CrewManifestModel), true);
        commonCrew!.CrewMembers = new List<CrewMemberModel>();
        var commonCrewMember = (CrewMemberModel?)Activator.CreateInstance(typeof(CrewMemberModel), true);
        commonCrewMember!.CitizenId = "90000001";
        commonCrewMember.NationalityCode = "PT";
        commonCrewMember.NationalityName = "Portugal";
        commonCrewMember.Name = "Approved Crew";
        commonCrew.CrewMembers.Add(commonCrewMember);

        var commonCargo = (CargoManifestModel?)Activator.CreateInstance(typeof(CargoManifestModel), true);
        commonCargo!.Loading = true;
        commonCargo.Unloading = false;
        commonCargo.Containers = new List<ContainerModel>();
        var baseContainer = (ContainerModel?)Activator.CreateInstance(typeof(ContainerModel), true);
        baseContainer!.ContainerId = GenerateIso6346ContainerId("APRU", existingCount + 10);
        baseContainer.CargoTeu = 1m;
        baseContainer.CargoType = "General";
        baseContainer.Description = "Approved container";
        baseContainer.Row = 1; baseContainer.Bay = 1; baseContainer.Tier = 1; baseContainer.SizeTeu = 1;
        commonCargo.Containers.Add(baseContainer);

        for (int i = 0; i < 10; i++)
        {
            var vvnIndex = startIndex + i;
            var id = $"{year}-APRAM-{(vvnIndex + 6):D6}";
            var model = (VesselVisitNotificationModel?)Activator.CreateInstance(typeof(VesselVisitNotificationModel), true);

            var date = i < 5 ? day1 : day2;
            var arrival = (DateModel?)Activator.CreateInstance(typeof(DateModel), true);
            arrival!.Day = date.Day; arrival.Month = date.Month; arrival.Year = date.Year;
            var departure = (DateModel?)Activator.CreateInstance(typeof(DateModel), true);
            departure!.Day = date.Day; departure.Month = date.Month; departure.Year = date.Year;

            var decision = new Decision(new PortAuthorityOfficerId(pa.PortAuthorityOfficerId), DateTimeOffset.UtcNow, VVNStatus.Approved, new Reason("Auto-approved (batch seed)"));

            // choose vessel (ensure index within range)
            var vessel = vessels.Count > i ? vessels[i] : vessels[i % vessels.Count];

            model!.VesselVisitNotificationId = id;
            model.VVNStatus = VVNStatus.Approved.ToString();

            // Create fresh crew manifest with one crew member (do not reuse the same CrewManifestModel instance)
            var crew = (CrewManifestModel?)Activator.CreateInstance(typeof(CrewManifestModel), true);
            crew!.CrewMembers = new System.Collections.Generic.List<CrewMemberModel>();
            var cm = (CrewMemberModel?)Activator.CreateInstance(typeof(CrewMemberModel), true);
            cm!.CitizenId = "90000001";
            cm.NationalityCode = "PT";
            cm.NationalityName = "Portugal";
            cm.Name = "Approved Crew";
            crew.CrewMembers.Add(cm);

            // Create fresh cargo manifest with a single ISO6346 container
            var cargo = (CargoManifestModel?)Activator.CreateInstance(typeof(CargoManifestModel), true);
            cargo!.Loading = true;
            cargo.Unloading = false;
            cargo.Containers = new System.Collections.Generic.List<ContainerModel>();
            var cont = (ContainerModel?)Activator.CreateInstance(typeof(ContainerModel), true);
            cont!.ContainerId = GenerateIso6346ContainerId("APRU", startIndex + i);
            cont.CargoTeu = 1m;
            cont.CargoType = "General";
            cont.Description = "Approved container";
            cont.Row = 1; cont.Bay = 1; cont.Tier = 1; cont.SizeTeu = 1;
            cargo.Containers.Add(cont);

            model.CrewManifest = crew;
            model.DateArrival = arrival;
            model.DateDeparture = departure;
            model.Reason = "Batch approved";
            model.Decisions = new System.Collections.Generic.List<string>() { decision.ToString() };
            model.CargoManifest = cargo;
            model.PortAuthorityOfficer = pa;
            model.Vessel = vessel;
            model.ShippingAgentRepresentative = rep;
            // For the last 5 VVNs (i >= 5) assign them to dockSecond so they use cranes in dock 2.
            model.AssignedDock = i >= 5 && dockSecond != null ? dockSecond : dockFirst;

            // When assigning to dockSecond, also update the vessel's current dock to match
            if (i >= 5 && dockSecond != null)
            {
                vessel.Dock = dockSecond;
                vessel.DockId = dockSecond.Id;
            }

            set.Add(model);
        }

        // final save of all inserted VVNs
        ctx.SaveChanges();

        // --- New block: create 10 more Approved VVNs all on the same day ---
        var totalAfterPreviousBatch = set.Count();
        var startIndexNew = totalAfterPreviousBatch + 1;

        var singleDay = DateTime.Today.AddDays(20);

        for (int i = 0; i < 10; i++)
        {
            var vvnIndex = startIndexNew + i;
            var id = $"{year}-APRAM-{(vvnIndex + 16):D6}";
            var model = (VesselVisitNotificationModel?)Activator.CreateInstance(typeof(VesselVisitNotificationModel), true);

            // All 10 VVNs on the same single day
            var arrival = (DateModel?)Activator.CreateInstance(typeof(DateModel), true);
            arrival!.Day = singleDay.Day;
            arrival.Month = singleDay.Month;
            arrival.Year = singleDay.Year;

            var departure = (DateModel?)Activator.CreateInstance(typeof(DateModel), true);
            departure!.Day = singleDay.Day;
            departure.Month = singleDay.Month;
            departure.Year = singleDay.Year;

            var decision = new Decision(new PortAuthorityOfficerId(pa.PortAuthorityOfficerId), DateTimeOffset.UtcNow, VVNStatus.Approved, new Reason("Batch single-day approval"));

            // choose vessel (ensure index within range)
            var vessel = vessels.Count > i ? vessels[i] : vessels[i % vessels.Count];

            model!.VesselVisitNotificationId = id;
            model.VVNStatus = VVNStatus.Approved.ToString();

            // Create fresh crew manifest with one crew member
            var crew = (CrewManifestModel?)Activator.CreateInstance(typeof(CrewManifestModel), true);
            crew!.CrewMembers = new List<CrewMemberModel>();
            var cm = (CrewMemberModel?)Activator.CreateInstance(typeof(CrewMemberModel), true);
            cm!.CitizenId = $"91{i:D6}";
            cm.NationalityCode = "PT";
            cm.NationalityName = "Portugal";
            var crewNames = new[] { "John Silva", "Maria Santos", "Pedro Costa", "Ana Oliveira", "Carlos Ferreira", "Sofia Gomes", "Miguel Alves", "Isabel Martins", "Luis Sousa", "Rita Rocha" };
            cm.Name = crewNames[i % crewNames.Length];
            crew.CrewMembers.Add(cm);

            // Create fresh cargo manifest with a single ISO6346 container
            var cargo = (CargoManifestModel?)Activator.CreateInstance(typeof(CargoManifestModel), true);
            cargo!.Loading = true;
            cargo.Unloading = false;
            cargo.Containers = new List<ContainerModel>();
            var cont = (ContainerModel?)Activator.CreateInstance(typeof(ContainerModel), true);
            cont!.ContainerId = GenerateIso6346ContainerId("SDYU", startIndexNew + i);
            cont.CargoTeu = 1m;
            cont.CargoType = "General";
            cont.Description = $"Single day container {i + 1}";
            cont.Row = 1; cont.Bay = 1; cont.Tier = 1; cont.SizeTeu = 1;
            cargo.Containers.Add(cont);

            model.CrewManifest = crew;
            model.DateArrival = arrival;
            model.DateDeparture = departure;
            model.Reason = "Single day batch approval";
            model.Decisions = new List<string>() { decision.ToString() };
            model.CargoManifest = cargo;
            model.PortAuthorityOfficer = pa;
            model.Vessel = vessel;
            model.ShippingAgentRepresentative = rep;
            model.AssignedDock = dockFirst;

            // When assigning to dock, also update the vessel's current dock to match
            if (dockFirst != null)
            {
                vessel.Dock = dockFirst;
                vessel.DockId = dockFirst.Id;
            }

            set.Add(model);
        }

        // final save of all single-day VVNs
        ctx.SaveChanges();
    }

    // Helper: generate ISO 6346 compliant container id (owner 3-letter + category U OR full 4-letter prefix + 6-digit serial + check digit)
    static string GenerateIso6346ContainerId(string ownerCode, int serial)
    {
        // Normalize ownerCode
        ownerCode = (ownerCode ?? string.Empty).ToUpperInvariant().Trim();
        string prefix;
        if (ownerCode.Length >= 4)
        {
            // Treat provided first 4 chars as full prefix (owner + category)
            prefix = ownerCode.Substring(0, 4);
        }
        else
        {
            // If only 3 chars provided (owner code without category), append category 'U'
            var owner3 = ownerCode.PadRight(3, 'X').Substring(0, 3);
            prefix = owner3 + 'U';
        }

        // Serial: 6 digits
        var serialStr = Math.Abs(serial % 1000000).ToString().PadLeft(6, '0');

        // Core to compute check: prefix (4 chars) + serialStr (6 chars) => 10 chars
        var core = prefix + serialStr; // length 10

        // mapping per ISO 6346 for letters
        var letterValues = new System.Collections.Generic.Dictionary<char,int>
        {
            ['A']=10,['B']=12,['C']=13,['D']=14,['E']=15,['F']=16,['G']=17,['H']=18,['I']=19,['J']=20,
            ['K']=21,['L']=23,['M']=24,['N']=25,['O']=26,['P']=27,['Q']=28,['R']=29,['S']=30,['T']=31,
            ['U']=32,['V']=34,['W']=35,['X']=36,['Y']=37,['Z']=38
        };

        long sum = 0;
        for (int pos = 0; pos < core.Length; pos++)
        {
            var c = core[pos];
            int val;
            if (char.IsDigit(c)) val = c - '0';
            else if (letterValues.ContainsKey(c)) val = letterValues[c];
            else val = 0;
            long weight = 1L << pos; // 2^pos
            sum += val * weight;
        }

        int remainder = (int)(sum % 11);
        int check = remainder == 10 ? 0 : remainder;

        return core + check.ToString();
    }
}
