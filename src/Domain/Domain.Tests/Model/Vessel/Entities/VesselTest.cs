using System;
using System.Collections.Generic;
using Xunit;
using Domain.Model.Vessel.Entities;
using Domain.Model.Vessel.ValueObjects;
using Domain.Model.Dock.Entities;
using Domain.Model.Dock.ValueObjects;
using Domain.Model.VesselType.Entities;
using Domain.Model.VesselType.ValueObjects;
using Domain.Model.ShippingAgent.Entities;
using Domain.Model.Shared;
using Domain.Model.ShippingAgent.ValueObjects;

namespace Domain.Tests.Model.Vessel.Entities
{
    public class VesselTest
    {
        /// <summary>
        /// Check if the constructor initializes properties correctly with valid values.
        /// </summary>
        [Fact]
        public void Constructor_ShouldInitializeProperties()
        {
            var imo = "1234567"; // valid IMO with correct check digit
            var vesselName = "Test Vessel";
            var size = 500;

            // Create VesselType
            var vesselType = new Domain.Model.VesselType.Entities.VesselType(
                new VesselTypeName("TypeA"),
                new Description("Test type"),
                new Capacity(1000),
                new Rows(10),
                new Bays(5),
                new Tiers(3)
            );

            // Create Dock
            var dock = new Domain.Model.Dock.Entities.Dock(
                DockId.Create("D00001"),
                DockName.Create("Main Dock"),
                Location.Create("Port A"),
                Length.Create(200),
                Depth.Create(20),
                MaxDraft.Create(15),
                new List<Domain.Model.VesselType.Entities.VesselType> { vesselType }
            );

            // Create ShippingAgent
            var shippingAgent = new ShippingAgent(
                new ShippingAgentId("SA001"),
                new Name("Agent One")
            );

            var vessel = new Domain.Model.Vessel.Entities.Vessel(imo, vesselName, size, vesselType, dock, shippingAgent);

            Assert.Equal(imo, vessel.GetVesselImo().ToString());
            Assert.Equal(vesselName, vessel.GetVesselName().ToString());
            Assert.Equal(size, vessel.GetVesselSize().teuValue);
            Assert.Equal("TypeA", vessel.GetVesselType().GetVesselTypeName().ToString());
            Assert.Equal("Main Dock", vessel.GetVesselDock()?.GetDockName().ToString());
            Assert.Equal("Agent One", vessel.ShippingAgent.GetName().ToString());
        }

        /// <summary>
        /// Updates properties and checks that they are updated correctly.
        /// </summary>
        [Fact]
        public void UpdateMethods_ShouldModifyProperties()
        {
            var vessel = CreateSampleVessel();

            // Update name
            vessel.UpdateVesselName(new VesselName("Updated Vessel"));
            Assert.Equal("Updated Vessel", vessel.GetVesselName().ToString());

            // Update size
            vessel.UpdateVesselSize(new Size(600));
            Assert.Equal(600, vessel.Size.teuValue);

            // Update IMO
            vessel.UpdateVesselImo(new IMO("9074729"));
            Assert.Equal("9074729", vessel.GetVesselImo().ToString());

            // Update VesselType
            var newType = new Domain.Model.VesselType.Entities.VesselType(
                new VesselTypeName("TypeB"),
                new Description("New Type"),
                new Capacity(2000),
                new Rows(12),
                new Bays(6),
                new Tiers(4)
            );
            vessel.UpdateVesselType(newType);
            Assert.Equal("TypeB", vessel.GetVesselType().GetVesselTypeName().ToString());

            // Update Dock
            var newDock = new Domain.Model.Dock.Entities.Dock(
                DockId.Create("D00002"),
                DockName.Create("Secondary Dock"),
                Location.Create("Port B"),
                Length.Create(300),
                Depth.Create(25),
                MaxDraft.Create(20),
                new List<Domain.Model.VesselType.Entities.VesselType> { newType }
            );
            vessel.UpdateVesselDock(newDock);
            Assert.Equal("Secondary Dock", vessel.GetVesselDock()?.GetDockName().ToString());

            // Update ShippingAgent
            var newAgent = new ShippingAgent(
                new ShippingAgentId("SA002"),
                new Name("Agent Two")
            );
            vessel.UpdateVesselOwner(newAgent);
            Assert.Equal("Agent Two", vessel.ShippingAgent.GetName().ToString());
        }

        /// <summary>
        /// Creates a sample Vessel with all dependencies.
        /// </summary>
        private static Domain.Model.Vessel.Entities.Vessel CreateSampleVessel()
        {
            var vesselType = new Domain.Model.VesselType.Entities.VesselType(
                new VesselTypeName("TypeA"),
                new Description("Test type"),
                new Capacity(1000),
                new Rows(10),
                new Bays(5),
                new Tiers(3)
            );

            var dock = new Domain.Model.Dock.Entities.Dock(
                DockId.Create("D23231"),
                DockName.Create("Main Dock"),
                Location.Create("Port A"),
                Length.Create(200),
                Depth.Create(20),
                MaxDraft.Create(15),
                new List<Domain.Model.VesselType.Entities.VesselType> { vesselType }
            );

            var shippingAgent = new ShippingAgent(
                new ShippingAgentId("SA001"),
                new Name("Agent One")
            );

            return new Domain.Model.Vessel.Entities.Vessel("1234567", "Test Vessel", 500, vesselType, dock, shippingAgent);
        }
    }
}
