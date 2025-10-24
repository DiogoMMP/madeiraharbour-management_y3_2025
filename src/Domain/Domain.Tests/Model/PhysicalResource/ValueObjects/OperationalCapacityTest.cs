// ...existing code...

using System;
using Xunit;
using Domain.Model.PhysicalResource.ValueObjects;

namespace Domain.Tests.Model.PhysicalResource
{
    /// <summary>
    /// Tests for OperationalCapacity value object.
    /// </summary>
    public class OperationalCapacityTest
    {
        /// <summary>
        /// Creating a crane capacity sets the correct kind and value.
        /// </summary>
        [Fact]
        public void ForCrane_SetsKindAndValue()
        {
            var oc = OperationalCapacity.ForCrane(24.5);
            Assert.Equal(OperationalCapacity.CapacityKind.Crane, oc.Kind);
            Assert.NotNull(oc.ContainersPerHour);
            Assert.Equal(24.5, oc.ContainersPerHour.Value, 6);
        }

        /// <summary>
        /// Creating a truck capacity sets the correct properties.
        /// </summary>
        [Fact]
        public void ForTruck_SetsValues()
        {
            var oc = OperationalCapacity.ForTruck(3, 45.0);
            Assert.Equal(OperationalCapacity.CapacityKind.Truck, oc.Kind);
            Assert.NotNull(oc.ContainersPerTrip);
            Assert.Equal(3, oc.ContainersPerTrip.Value);
            Assert.NotNull(oc.AverageSpeedKmph);
            Assert.Equal(45.0, oc.AverageSpeedKmph.Value, 6);
        }

        /// <summary>
        /// Creating a generic capacity sets GenericValue.
        /// </summary>
        [Fact]
        public void ForGeneric_SetsValue()
        {
            var oc = OperationalCapacity.ForGeneric(10);
            Assert.Equal(OperationalCapacity.CapacityKind.Generic, oc.Kind);
            Assert.NotNull(oc.GenericValue);
            Assert.Equal(10, oc.GenericValue.Value);
        }

        /// <summary>
        /// CreateFor enforces required parameters per resource type.
        /// </summary>
        [Fact]
        public void CreateFor_ThrowsOnMissingParameters()
        {
            // Crane without containersPerHour
            Assert.Throws<ArgumentException>(() => OperationalCapacity.CreateFor(PhysicalResourceType.FixedCrane));

            // Truck without both params
            Assert.Throws<ArgumentException>(() => OperationalCapacity.CreateFor(PhysicalResourceType.Truck, containersPerTrip: 2));
        }

        /// <summary>
        /// EnsureCompatibleWith throws when capacity kind doesn't match resource type.
        /// </summary>
        [Fact]
        public void EnsureCompatibleWith_ThrowsOnMismatch()
        {
            var craneCap = OperationalCapacity.ForCrane(20.0);
            Assert.Throws<InvalidOperationException>(() => craneCap.EnsureCompatibleWith(PhysicalResourceType.Truck));

            var truckCap = OperationalCapacity.ForTruck(2, 30.0);
            Assert.Throws<InvalidOperationException>(() => truckCap.EnsureCompatibleWith(PhysicalResourceType.FixedCrane));
        }

        /// <summary>
        /// Equality works across same values.
        /// </summary>
        [Fact]
        public void Equals_WorksForSameValues()
        {
            var a = OperationalCapacity.ForTruck(2, 50.0);
            var b = OperationalCapacity.ForTruck(2, 50.0);
            Assert.Equal(a, b);
            Assert.Equal(a.GetHashCode(), b.GetHashCode());
        }
    }
}
