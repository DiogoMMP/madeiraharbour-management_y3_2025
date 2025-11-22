namespace Bootstrap.Seeder.DataInject;

using System;
using System.Linq;
using DataModel.Model;
using DataModel.Repository;

public static class DockInjector
{
    public static void Seed(DatabaseContext ctx)
    {
        if (!ctx.Docks.Any())
        {
            Console.WriteLine("\nSeeding Docks...\n");

            var vesselTypes = ctx.VesselTypes.ToList();
            var docksToAdd = new List<DockDataModel>();

            for (int i = 1; i <= 6; i++)
            {
                var dock = (DockDataModel?)Activator.CreateInstance(typeof(DockDataModel), true);
                if (dock == null)
                    throw new InvalidOperationException("Unable to create DockDataModel instance via Activator.");

                dock.DockId = $"D0000{i}";
                dock.DockName = $"Dock 0000{i}";
                dock.Location = $"Pier {i}";
                dock.Length = 200m + (i * 50);
                dock.Depth = 8m + i;
                dock.MaxDraft = dock.Depth - 1;

                if (vesselTypes.Any())
                {
                    if (i == 1)
                        dock.VesselTypes = new List<VesselTypeModel>(vesselTypes);
                    else
                        dock.VesselTypes = vesselTypes.Take(Math.Min(i, vesselTypes.Count)).ToList();
                }

                docksToAdd.Add(dock);
            }

            ctx.Docks.AddRange(docksToAdd);
            ctx.SaveChanges();
        }
    }
}
