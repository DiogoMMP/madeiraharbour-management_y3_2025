namespace Bootstrap.Seeder.DataInject;

using System;
using System.Linq;
using DataModel.Model;
using DataModel.Repository;

public static class StorageAreaInjector
{
    public static void Seed(DatabaseContext ctx)
    {
        if (ctx.StorageAreas.Any())
            return;

        Console.WriteLine("\nSeeding Storage Areas...\n");

        var storage1 = new StorageAreaModel
        {
            StorageId = "SA00001",
            Ocuppancy = 0,
            StorageType = "Yard",
            Location = "North Yard",
            Rows = 10,
            Bays = 5,
            Tiers = 2,
            Capacity = 10 * 5 * 2,
            Distances = System.Text.Json.JsonSerializer.Serialize(new System.Collections.Generic.Dictionary<string, int>
            {
                { "Dock 00001", 150 },
                { "Dock 00002", 300 }
            })
        };

        var storage2 = new StorageAreaModel
        {
            StorageId = "SA00002",
            Ocuppancy = 0,
            StorageType = "Warehouse",
            Location = "South Yard",
            Rows = 5,
            Bays = 4,
            Tiers = 3,
            Capacity = 5 * 4 * 3,
            Distances = System.Text.Json.JsonSerializer.Serialize(new System.Collections.Generic.Dictionary<string, int>
            {
                { "Dock 00001", 200 },
                { "Dock 00003", 400 }
            })
        };

        ctx.StorageAreas.AddRange(storage1, storage2);
        ctx.SaveChanges();
    }
}
