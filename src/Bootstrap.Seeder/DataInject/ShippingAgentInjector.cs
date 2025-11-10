namespace Bootstrap.Seeder.DataInject;

using System;
using System.Linq;
using DataModel.Model;
using DataModel.Repository;

public static class ShippingAgentInjector
{
    public static void Seed(DatabaseContext ctx)
    {
        if (!ctx.ShippingAgents.Any())
        {
            Console.WriteLine("\nSeeding Shipping Agents...\n");

            var agent1 = new ShippingAgentModel
            {
                ShippingAgentId = "SA001",
                Name = "Default Agent"
            };

            var agent2 = new ShippingAgentModel
            {
                ShippingAgentId = "SA002",
                Name = "Another Agent"
            };

            var agent3 = new ShippingAgentModel
            {
                ShippingAgentId = "SA003",
                Name = "Third Agent"
            };

            ctx.ShippingAgents.AddRange(agent1, agent2, agent3);
            ctx.SaveChanges();
        }
    }
}
