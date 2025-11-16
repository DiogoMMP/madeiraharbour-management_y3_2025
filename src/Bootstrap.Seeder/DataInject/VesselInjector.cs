namespace Bootstrap.Seeder.DataInject;

using System;
using System.Linq;
using DataModel.Model;
using DataModel.Repository;

public static class VesselInjector
{
    public static void Seed(DatabaseContext ctx)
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
                DockId = null,
                ShippingAgent = agents[0],
                OwnerId = agents[0].Id
            };

            var v2 = new VesselModel
            {
                IMO = GenerateImo(234567),
                VesselName = "Beta Seeder",
                Size = 3000,
                VesselTypeId = vesselTypes.Count > 1 ? vesselTypes[1].Id : vesselTypes[0].Id,
                DockId = null,
                ShippingAgent = agents[Math.Min(1, agents.Count - 1)],
                OwnerId = agents[Math.Min(1, agents.Count - 1)].Id
            };

            var v3 = new VesselModel
            {
                IMO = GenerateImo(345678),
                VesselName = "Gamma Seeder",
                Size = 8000,
                VesselTypeId = vesselTypes.Count > 2 ? vesselTypes[2].Id : vesselTypes[0].Id,
                DockId = null,
                ShippingAgent = agents[Math.Min(2, agents.Count - 1)],
                OwnerId = agents[Math.Min(2, agents.Count - 1)].Id
            };
            
            var v4 = new VesselModel
            {
                IMO = GenerateImo(456789),
                VesselName = "Delta Seeder",
                Size = 15000,
                VesselTypeId = vesselTypes.Count > 3 ? vesselTypes[3].Id : vesselTypes[0].Id,
                DockId = null,
                ShippingAgent = agents[0],
                OwnerId = agents[0].Id
            };

            ctx.Vessels.AddRange(v1, v2, v3, v4);
            ctx.SaveChanges();
        }
    }

    private static string GenerateImo(int sixDigitNumber)
    {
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
}
