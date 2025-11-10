namespace Bootstrap.Seeder.DataInject;

using System;
using System.Linq;
using DataModel.Model;
using DataModel.Repository;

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

        if (!vessels.Any())
        {
            Console.WriteLine("Cannot seed VVN: no vessels present.");
            return;
        }

        int existingCount = set.Count();
        int year = DateTime.Today.Year;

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

        set.AddRange(vvn1, vvn2);
        ctx.SaveChanges();
    }
}
