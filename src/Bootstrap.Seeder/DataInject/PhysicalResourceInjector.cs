namespace Bootstrap.Seeder.DataInject;

using System;
using System.Linq;
using DataModel.Model;
using DataModel.Repository;

public static class PhysicalResourceInjector
{
    public static void Seed(DatabaseContext ctx)
    {
        if (ctx.PhysicalResources.Any())
            return;

        Console.WriteLine("\nSeeding Physical Resources...\n");

        var docks = ctx.Docks.ToList();
        var storageAreas = ctx.StorageAreas.ToList();
        var qualifications = ctx.Qualifications.ToList();

        var pr1 = new PhysicalResourceModel
        {
            PhysicalResourceId = "CR-001",
            Description = "Ship-to-shore crane",
            ResourceType = 1,
            Status = 1,
            SetupSeconds = 300,
            CapacityKind = 1,
            ContainersPerHour = 30.0,
            AssignedDockName = docks.FirstOrDefault()?.DockName,
            AssignedDockId = docks.FirstOrDefault()?.Id,
            AssignedStorageAreaId = storageAreas.FirstOrDefault()?.Id,
            Qualifications = qualifications.Take(1).ToList(),
            CreatedAt = DateTime.UtcNow,
            UpdatedAt = DateTime.UtcNow
        };

        var pr2 = new PhysicalResourceModel
        {
            PhysicalResourceId = "TR-001",
            Description = "Yard truck",
            ResourceType = 2,
            Status = 1,
            SetupSeconds = 60,
            CapacityKind = 2,
            ContainersPerTrip = 2,
            AverageSpeedKmph = 25.0,
            AssignedDockName = docks.Count > 1 ? docks[1].DockName : docks.FirstOrDefault()?.DockName,
            AssignedDockId = docks.Count > 1 ? docks[1].Id : docks.FirstOrDefault()?.Id,
            AssignedStorageAreaId = storageAreas.Count > 1 ? storageAreas[1].Id : storageAreas.FirstOrDefault()?.Id,
            Qualifications = qualifications.Skip(1).Take(1).ToList(),
            CreatedAt = DateTime.UtcNow,
            UpdatedAt = DateTime.UtcNow
        };

        var pr3 = new PhysicalResourceModel
        {
            PhysicalResourceId = "GEN-001",
            Description = "Generic support equipment",
            ResourceType = 0,
            Status = 0,
            SetupSeconds = 0,
            CapacityKind = 0,
            GenericValue = 1,
            Qualifications = new List<QualificationDataModel>(qualifications),
            CreatedAt = DateTime.UtcNow,
            UpdatedAt = DateTime.UtcNow
        };

        var pr4 = new PhysicalResourceModel
        {
            PhysicalResourceId = "CR-002",
            Description = "Ship-to-shore crane 2",
            ResourceType = 1,
            Status = 1,
            SetupSeconds = 300,
            CapacityKind = 1,
            ContainersPerHour = 28.0,
            AssignedDockName = docks.Count > 1 ? docks[1].DockName : docks.FirstOrDefault()?.DockName,
            AssignedDockId = docks.Count > 1 ? docks[1].Id : docks.FirstOrDefault()?.Id,
            CreatedAt = DateTime.UtcNow,
            UpdatedAt = DateTime.UtcNow
        };

        var pr5 = new PhysicalResourceModel
        {
            PhysicalResourceId = "CR-003",
            Description = "Ship-to-shore crane 3",
            ResourceType = 1,
            Status = 1,
            SetupSeconds = 300,
            CapacityKind = 1,
            ContainersPerHour = 26.0,
            AssignedDockName = docks.Count > 2 ? docks[2].DockName : docks.FirstOrDefault()?.DockName,
            AssignedDockId = docks.Count > 2 ? docks[2].Id : docks.FirstOrDefault()?.Id,
            CreatedAt = DateTime.UtcNow,
            UpdatedAt = DateTime.UtcNow
        };

        ctx.PhysicalResources.AddRange(pr1, pr2, pr3, pr4, pr5);
        // Ensure dock 2 (if present) has at least two cranes assigned so other seeders/tests
        // that expect multiple cranes on dock 2 will work reliably.
        if (docks.Count > 1)
        {
            var dock2 = docks[1];
            // Add two more cranes explicitly assigned to dock 2
            var prExtra1 = new PhysicalResourceModel
            {
                PhysicalResourceId = "CR-004",
                Description = "Additional ship-to-shore crane",
                ResourceType = 1,
                Status = 1,
                SetupSeconds = 300,
                CapacityKind = 1,
                ContainersPerHour = 25.0,
                AssignedDockName = dock2.DockName,
                AssignedDockId = dock2.Id,
                CreatedAt = DateTime.UtcNow,
                UpdatedAt = DateTime.UtcNow
            };

            var prExtra2 = new PhysicalResourceModel
            {
                PhysicalResourceId = "CR-005",
                Description = "Additional ship-to-shore crane",
                ResourceType = 1,
                Status = 1,
                SetupSeconds = 300,
                CapacityKind = 1,
                ContainersPerHour = 24.0,
                AssignedDockName = dock2.DockName,
                AssignedDockId = dock2.Id,
                CreatedAt = DateTime.UtcNow,
                UpdatedAt = DateTime.UtcNow
            };

            ctx.PhysicalResources.AddRange(prExtra1, prExtra2);
        }
        ctx.SaveChanges();
    }
}
