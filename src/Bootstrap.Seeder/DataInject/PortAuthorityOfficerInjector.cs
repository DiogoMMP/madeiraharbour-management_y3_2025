namespace Bootstrap.Seeder.DataInject;

using System;
using System.Linq;
using DataModel.Model;
using DataModel.Repository;

public static class PortAuthorityOfficerInjector
{
    public static void Seed(DatabaseContext ctx, List<UserModel> users)
    {
        if (ctx.PortAuthorityOfficers.Any())
            return;

        Console.WriteLine("\nSeeding PortAuthorityOfficers...\n");
        
        // Filter eligible users by role
        var eligibleUsers = users
            .Where(u => string.Equals(u.Role, "PortAuthority", StringComparison.OrdinalIgnoreCase)
                        || string.Equals(u.Role, "Admin", StringComparison.OrdinalIgnoreCase))
            .ToList();

        if (eligibleUsers.Count == 0)
        {
            Console.WriteLine("No eligible users (PortAuthority/Admin) found to seed representatives.");
            return;
        }
        
        foreach (var user in eligibleUsers)
        {
            var model = (PortAuthorityOfficerModel?)Activator.CreateInstance(typeof(PortAuthorityOfficerModel), true)!;
            model.PortAuthorityOfficerId = user.UserId;
            model.Name = user.Name;
            ctx.PortAuthorityOfficers.Add(model);
        }

        ctx.SaveChanges();
    }
}
