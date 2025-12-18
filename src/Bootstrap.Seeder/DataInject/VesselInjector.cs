using Domain.Model.Vessel.ValueObjects;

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

            // Track used IMOs (existing in DB and those we generate during this run)
            var usedImos = new System.Collections.Generic.HashSet<string>(StringComparer.OrdinalIgnoreCase);
            try
            {
                foreach (var existing in ctx.Vessels.Select(v => v.IMO)) usedImos.Add(existing);
            }
            catch
            {
                // ignore DB read issues here; we'll still try to avoid obvious duplicates
            }

            var v1 = new VesselModel
            {
                IMO = GenerateUniqueImo(ctx, 123456, usedImos),
                VesselName = "Alpha Seeder",
                Size = 1200,
                VesselTypeId = vesselTypes[0].Id,
                DockId = null,
                ShippingAgent = agents[0],
                OwnerId = agents[0].Id
            };

            var v2 = new VesselModel
            {
                IMO = GenerateUniqueImo(ctx, 234567, usedImos),
                VesselName = "Beta Seeder",
                Size = 3000,
                VesselTypeId = vesselTypes.Count > 1 ? vesselTypes[1].Id : vesselTypes[0].Id,
                DockId = null,
                ShippingAgent = agents[Math.Min(1, agents.Count - 1)],
                OwnerId = agents[Math.Min(1, agents.Count - 1)].Id
            };

            var v3 = new VesselModel
            {
                IMO = GenerateUniqueImo(ctx, 345678, usedImos),
                VesselName = "Gamma Seeder",
                Size = 8000,
                VesselTypeId = vesselTypes.Count > 2 ? vesselTypes[2].Id : vesselTypes[0].Id,
                DockId = null,
                ShippingAgent = agents[Math.Min(2, agents.Count - 1)],
                OwnerId = agents[Math.Min(2, agents.Count - 1)].Id
            };
            
            var v4 = new VesselModel
            {
                IMO = GenerateUniqueImo(ctx, 456789, usedImos),
                VesselName = "Delta Seeder",
                Size = 15000,
                VesselTypeId = vesselTypes.Count > 3 ? vesselTypes[3].Id : vesselTypes[0].Id,
                DockId = null,
                ShippingAgent = agents[0],
                OwnerId = agents[0].Id
            };

            var v5 = new VesselModel
            {
                IMO = GenerateUniqueImo(ctx, 567891, usedImos),
                VesselName = "Epsilon Voyager",
                Size = 5500,
                VesselTypeId = vesselTypes.Count > 1 ? vesselTypes[1].Id : vesselTypes[0].Id,
                DockId = null,
                ShippingAgent = agents[Math.Min(1, agents.Count - 1)],
                OwnerId = agents[Math.Min(1, agents.Count - 1)].Id
            };

            var v6 = new VesselModel
            {
                IMO = GenerateUniqueImo(ctx, 678912, usedImos),
                VesselName = "Zeta Explorer",
                Size = 9200,
                VesselTypeId = vesselTypes.Count > 2 ? vesselTypes[2].Id : vesselTypes[0].Id,
                DockId = null,
                ShippingAgent = agents[Math.Min(2, agents.Count - 1)],
                OwnerId = agents[Math.Min(2, agents.Count - 1)].Id
            };

            var v7 = new VesselModel
            {
                IMO = GenerateUniqueImo(ctx, 789123, usedImos),
                VesselName = "Eta Carrier",
                Size = 12000,
                VesselTypeId = vesselTypes.Count > 3 ? vesselTypes[3].Id : vesselTypes[0].Id,
                DockId = null,
                ShippingAgent = agents[0],
                OwnerId = agents[0].Id
            };

            ctx.Vessels.AddRange(v1, v2, v3, v4, v5, v6, v7);

            // Add additional vessels to ensure we have enough for seeding VVNs (15 more vessels)
            var vesselNames = new[] { 
                "Theta Navigator", "Iota Transporter", "Kappa Merchant", "Lambda Freighter", "Mu Cruiser",
                "Nu Tanker", "Xi Bulker", "Omicron Carrier", "Pi Voyager", "Rho Express",
                "Sigma Trader", "Tau Pioneer", "Upsilon Star", "Phi Ocean", "Chi Mariner"
            };
            var sizes = new[] { 2500, 4800, 7200, 11000, 6300, 8900, 13500, 3200, 5700, 9800, 14200, 4100, 6800, 10500, 7900 };
            
            var extra = new List<VesselModel>();
            int baseSeed = 567890;
            for (int i = 0; i < 15; i++)
            {
                var ev = new VesselModel
                {
                    IMO = GenerateUniqueImo(ctx, baseSeed + i * 17, usedImos),
                    VesselName = vesselNames[i],
                    Size = sizes[i],
                    VesselTypeId = vesselTypes[i % vesselTypes.Count].Id,
                    DockId = null,
                    ShippingAgent = agents[i % agents.Count],
                    OwnerId = agents[i % agents.Count].Id
                };
                extra.Add(ev);
            }

            // Add 8 more vessels to reach 30 total vessels
            var moreNames = new[] {
                "Psi Navigator", "Omega Trader", "Alpha II", "Beta II",
                "Gamma II", "Delta II", "Epsilon II", "Zeta II"
            };
            var moreSizes = new[] { 8600, 7400, 2100, 2600, 8400, 11600, 5300, 9400 };
            for (int j = 0; j < moreNames.Length; j++)
            {
                var idx = j + 15; // continue seeds after previous extra loop
                var ev = new VesselModel
                {
                    IMO = GenerateUniqueImo(ctx, baseSeed + idx * 17, usedImos),
                    VesselName = moreNames[j],
                    Size = moreSizes[j],
                    VesselTypeId = vesselTypes[(idx) % vesselTypes.Count].Id,
                    DockId = null,
                    ShippingAgent = agents[(idx) % agents.Count],
                    OwnerId = agents[(idx) % agents.Count].Id
                };
                extra.Add(ev);
            }

            ctx.Vessels.AddRange(extra);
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

    // Generate a unique IMO not present in the database or in the usedImos set. Tries incremental seeds if collisions occur.
    private static string GenerateUniqueImo(DatabaseContext ctx, int initialSeed, System.Collections.Generic.HashSet<string> usedImos)
    {
        int attempts = 0;
        int seed = initialSeed;
        while (attempts < 1000)
        {
            var imo = GenerateImo(seed);
            // ensure 7-digit numeric string
            if (!string.IsNullOrWhiteSpace(imo) && imo.Length == 7 && imo.All(char.IsDigit))
            {
                // check both DB and local used set
                bool existsInDb = false;
                try { existsInDb = ctx.Vessels.Any(v => v.IMO == imo); } catch { existsInDb = false; }
                if (!existsInDb && !usedImos.Contains(imo))
                {
                    // validate against domain IMO value object
                    try
                    {
                        _ = new IMO(imo);
                        usedImos.Add(imo);
                        return imo;
                    }
                    catch
                    {
                        // invalid by domain rules; continue searching
                    }
                }
            }
            // vary seed to produce different digits
            seed += 1 + (attempts % 7);
            attempts++;
        }
        // fallback: return generated imo for last seed even if duplicate
        var final = GenerateImo(seed);
        try { _ = new IMO(final); } catch { }
        usedImos.Add(final);
        return final;
    }
}
