namespace Bootstrap.Seeder.DataInject;

using System;
using System.Linq;
using DataModel.Model;
using DataModel.Repository;

public static class ShippingAgentRepresentativeInjector
{
    public static void Seed(DatabaseContext ctx)
    {
        if (ctx.ShippingAgentRepresentatives.Any())
            return;

        Console.WriteLine("\nSeeding ShippingAgentRepresentatives ...\n");

        var reps = new[]
        {
            new { Id = "REP001", AgentId = "SA001", Name = "Rep 1" },
            new { Id = "REP002", AgentId = "SA002", Name = "Rep 2" },
            new { Id = "REP003", AgentId = "SA003", Name = "Rep 3" }
        };

        foreach (var r in reps)
        {
            if (ctx.ShippingAgentRepresentatives.Any(x => x.ShippingAgentRepresentativeId == r.Id))
                continue;

            var agent = ctx.ShippingAgents.FirstOrDefault(x => x.ShippingAgentId == r.AgentId);
            if (agent == null)
            {
                Console.WriteLine($"Skipping representative {r.Id}: ShippingAgent '{r.AgentId}' not found.");
                continue; // do not create representative without an existing agent
            }

            var rep = (ShippingAgentRepresentativeModel?)Activator.CreateInstance(typeof(ShippingAgentRepresentativeModel), true)!;
            rep.ShippingAgentRepresentativeId = r.Id;
            rep.Name = r.Name;
            rep.ShippingAgent = agent;
            ctx.ShippingAgentRepresentatives.Add(rep);
        }

        ctx.SaveChanges();
    }
}
