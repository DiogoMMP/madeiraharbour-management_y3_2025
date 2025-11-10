namespace Bootstrap.Seeder.DataInject;

using System;
using System.Linq;
using DataModel.Model;
using DataModel.Repository;

public static class PortAuthorityOfficerInjector
{
    public static void Seed(DatabaseContext ctx)
    {
        if (ctx.PortAuthorityOfficers.Any())
            return;

        Console.WriteLine("\nSeeding PortAuthorityOfficers...\n");

        var paos = new[]
        {
            new { Id = "PAO201" },
            new { Id = "PAO301" },
            new { Id = "PAO401" }
        };

        foreach (var p in paos)
        {
            if (ctx.PortAuthorityOfficers.Any(x => x.PortAuthorityOfficerId == p.Id))
                continue;

            var model = (PortAuthorityOfficerModel?)Activator.CreateInstance(typeof(PortAuthorityOfficerModel), true)!;
            model.PortAuthorityOfficerId = p.Id;
            ctx.PortAuthorityOfficers.Add(model);
        }

        ctx.SaveChanges();
    }
}

