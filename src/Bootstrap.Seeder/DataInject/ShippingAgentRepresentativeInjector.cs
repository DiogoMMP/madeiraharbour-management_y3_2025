namespace Bootstrap.Seeder.DataInject;

using System;
using System.Linq;
using System.Collections.Generic;
using DataModel.Model;
using DataModel.Repository;

public static class ShippingAgentRepresentativeInjector
{
    public static void Seed(DatabaseContext ctx, List<UserModel> users)
    {
        if (ctx.ShippingAgentRepresentatives.Any())
            return;

        Console.WriteLine("\nSeeding ShippingAgentRepresentatives ...\n");

        // Filter eligible users by role
        var eligibleUsers = users
            .Where(u => string.Equals(u.Role, "ShippingAgentRepresentative", StringComparison.OrdinalIgnoreCase)
                     || string.Equals(u.Role, "Admin", StringComparison.OrdinalIgnoreCase))
            .ToList();

        if (eligibleUsers.Count == 0)
        {
            Console.WriteLine("No eligible users (ShippingAgentRepresentative/Admin) found to seed representatives.");
            return;
        }

        // Available agent IDs to assign (round-robin)
        var agentIds = new[] { "SA001", "SA002", "SA003" };

        int index = 0;
        foreach (var user in eligibleUsers)
        {
            // Assign agent in round-robin manner
            var agentId = agentIds[index % agentIds.Length];
            index++;

            var agent = ctx.ShippingAgents.FirstOrDefault(x => x.ShippingAgentId == agentId);
            if (agent == null)
            {
                Console.WriteLine($"Skipping representative {user.Id}: ShippingAgent '{agentId}' not found.");
                continue; // do not create representative without an existing agent
            }

            var rep = (ShippingAgentRepresentativeModel?)Activator.CreateInstance(typeof(ShippingAgentRepresentativeModel), true)!;
            rep.ShippingAgentRepresentativeId = user.UserId;
            rep.Name = user.Name;
            rep.ShippingAgent = agent;
            ctx.ShippingAgentRepresentatives.Add(rep);
        }

        ctx.SaveChanges();
    }
}
