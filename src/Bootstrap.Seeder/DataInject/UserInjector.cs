using DataModel.Repository;
using DataModel.Model;

namespace Bootstrap.Seeder.DataInject;

public static class UserInjector
{
    public static void Seed(DatabaseContext ctx)
    {
        if (ctx.Users.Any())
            return;

        Console.WriteLine("\nSeeding Users...\n");

        var usersToAdd = new List<UserModel>();

        // Log Operator
        var logOp = new UserModel
        {
            UserId = Guid.NewGuid().ToString(),
            Name = "Log Operator",
            Email = "diogoveiros2004@gmail.com",
            Role = "LogisticsOperator",
            Status = "Active"
        };
        usersToAdd.Add(logOp);

        // Shipping Agent Representative
        var shippingAgent = new UserModel
        {
            UserId = Guid.NewGuid().ToString(),
            Name = "Shipping Agent Representative",
            Email = "diogoveirospro@gmail.com",
            Role = "ShippingAgentRepresentative",
            Status = "Active"
        };
        usersToAdd.Add(shippingAgent);

        // Port Authority Officer
        var portAuth = new UserModel
        {
            UserId = Guid.NewGuid().ToString(),
            Name = "Port Authority Officer",
            Email = "diogoveiros10@gmail.com",
            Role = "PortAuthority",
            Status = "Active"
        };
        usersToAdd.Add(portAuth);

        // Admin
        var admin = new UserModel
        {
            UserId = Guid.NewGuid().ToString(),
            Name = "Administrator",
            Email = "diogoveiros20@gmail.com",
            Role = "Admin",
            Status = "Active"
        };
        usersToAdd.Add(admin);

        ctx.Users.AddRange(usersToAdd);
        ctx.SaveChanges();

        Console.WriteLine($"Seeded {usersToAdd.Count} users successfully.");
    }
}