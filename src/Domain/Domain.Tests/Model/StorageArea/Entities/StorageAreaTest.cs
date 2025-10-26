using System;
using System.Collections.Generic;
using Domain.Model.Container.Entities;
using Domain.Model.Shared;
using Domain.Model.StorageArea.ValueObjects;
using Xunit;

namespace Domain.Tests.Model.StorageArea.Entities
{
    public class StorageAreaTest
    {
        private global::Domain.Model.StorageArea.Entities.StorageArea MakeDefault(string storageId = "SA00010")
        {
            var id = StorageId.Create(storageId);
            var ocu = new Ocuppancy(1);
            var type = StorageType.FromString("Yard");
            var cap = new Capacity(100);
            var loc = Location.Create("LocX");
            var rows = new Rows(1);
            var bays = new Bays(1);
            var tiers = new Tiers(1);
            return new Domain.Model.StorageArea.Entities.StorageArea(id, ocu, type, cap, loc, rows, bays, tiers,
                new List<Container>());
        }

        [Fact]
        public void Constructor_WithValidParameters_SetsProperties()
        {
            var sa = MakeDefault("SA00011");
            Assert.Equal("SA00011", sa.StorageId.Value);
            Assert.Equal(1, sa.Ocuppancy.Value);
            Assert.Equal(100, sa.Capacity.Value);
            Assert.Equal("LocX", sa.Location.Value);
        }

        [Fact]
        public void UpdateOcuppancy_ToTooLarge_Throws()
        {
            var sa = MakeDefault("SA00013");
            sa.UpdateCapacity(new Capacity(5));
            var newOcu = new Ocuppancy(6);
            Assert.Throws<ArgumentException>(() => sa.UpdateOcuppancy(newOcu));
        }

        [Fact]
        public void UpdateCapacity_ToTooSmall_Throws()
        {
            var sa = MakeDefault("SA00014");
            sa.UpdateOcuppancy(new Ocuppancy(10));
            // Only assert that an ArgumentException is thrown when trying to reduce capacity
            Assert.Throws<ArgumentException>(() => sa.UpdateCapacity(new Capacity(9)));
        }

        [Fact]
        public void AddOrUpdateDistance_AddsAndRounds()
        {
            var sa = MakeDefault("SA00015");
            sa.AddOrUpdateDistance("DockA", 12.34567m);
            var d = sa.GetDistances();
            Assert.True(d.ContainsKey("DockA"));
            Assert.Equal(12.346m, d["DockA"]);
        }

        [Fact]
        public void AddOrUpdateDistance_Negative_Throws()
        {
            var sa = MakeDefault("SA00016");
            Assert.Throws<ArgumentOutOfRangeException>(() => sa.AddOrUpdateDistance("DockA", -1m));
        }

        [Fact]
        public void AddAllowedDock_AddsAndIgnoreDuplicates_RemoveWorks()
        {
            var sa = MakeDefault("SA00017");
            sa.AddAllowedDock("D1");
            sa.AddAllowedDock("d1"); // duplicate different case
            var allowed = sa.GetAllowedDockNames();
            Assert.Single(allowed);
            Assert.Equal("D1", allowed[0]);

            sa.AddAllowedDock("D2");
            Assert.Equal(2, sa.GetAllowedDockNames().Count);

            sa.RemoveAllowedDock("D1");
            Assert.DoesNotContain("D1", sa.GetAllowedDockNames());
        }
    }
}