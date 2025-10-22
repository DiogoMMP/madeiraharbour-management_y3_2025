namespace Domain.Model.PhysicalResource.ValueObjects;

using System;

/// <summary>
/// Represents the operational capacity of a Physical Resource.
/// Supports different shapes depending on the resource type:
/// - Crane: average containers per hour (double)
/// - Truck: containers per trip (int) and average speed (km/h as double)
/// - Generic: a single integer capacity value
/// </summary>
public sealed class OperationalCapacity
{
    public enum CapacityKind { Generic, Crane, Truck }

    public CapacityKind Kind { get; }

    // Generic capacity (fallback)
    public int? GenericValue { get; }

    // Crane-specific
    public double? ContainersPerHour { get; }

    // Truck-specific
    public int? ContainersPerTrip { get; }
    public double? AverageSpeedKmph { get; }

    // Parameterless ctor for ORMs/serializers
    private OperationalCapacity()
    {
        Kind = CapacityKind.Generic;
    }

    private OperationalCapacity(int genericValue)
    {
        if (genericValue <= 0) throw new ArgumentException("Generic capacity must be > 0.", nameof(genericValue));
        Kind = CapacityKind.Generic;
        GenericValue = genericValue;
    }

    private OperationalCapacity(double containersPerHour)
    {
        if (containersPerHour <= 0) throw new ArgumentException("Containers per hour must be > 0.", nameof(containersPerHour));
        Kind = CapacityKind.Crane;
        ContainersPerHour = containersPerHour;
    }

    private OperationalCapacity(int containersPerTrip, double averageSpeedKmph)
    {
        if (containersPerTrip <= 0) throw new ArgumentException("Containers per trip must be > 0.", nameof(containersPerTrip));
        if (averageSpeedKmph <= 0) throw new ArgumentException("Average speed must be > 0.", nameof(averageSpeedKmph));

        Kind = CapacityKind.Truck;
        ContainersPerTrip = containersPerTrip;
        AverageSpeedKmph = averageSpeedKmph;
    }

    // Factories
    public static OperationalCapacity ForGeneric(int value) => new OperationalCapacity(value);

    public static OperationalCapacity ForCrane(double containersPerHour) => new OperationalCapacity(containersPerHour);

    public static OperationalCapacity ForTruck(int containersPerTrip, double averageSpeedKmph) => new OperationalCapacity(containersPerTrip, averageSpeedKmph);

    /// <summary>
    /// Creates an OperationalCapacity appropriate for the given PhysicalResourceType.
    /// This prevents mismatches between resource type and capacity shape.
    /// </summary>
    public static OperationalCapacity CreateFor(PhysicalResourceType resourceType,
        int? genericValue = null,
        double? containersPerHour = null,
        int? containersPerTrip = null,
        double? averageSpeedKmph = null)
    {
        return resourceType switch
        {
            PhysicalResourceType.FixedCrane or PhysicalResourceType.MobileCrane =>
                containersPerHour.HasValue
                    ? ForCrane(containersPerHour.Value)
                    : throw new ArgumentException("Crane type requires containersPerHour.", nameof(containersPerHour)),

            PhysicalResourceType.Truck =>
                (containersPerTrip.HasValue && averageSpeedKmph.HasValue)
                    ? ForTruck(containersPerTrip.Value, averageSpeedKmph.Value)
                    : throw new ArgumentException("Truck type requires containersPerTrip and averageSpeedKmph."),

            _ => genericValue.HasValue
                    ? ForGeneric(genericValue.Value)
                    : throw new ArgumentException("Generic/Other type requires genericValue.", nameof(genericValue)),
        };
    }

    /// <summary>
    /// Validates that this OperationalCapacity is compatible with the given PhysicalResourceType.
    /// Throws InvalidOperationException when incompatible.
    /// </summary>
    public void EnsureCompatibleWith(PhysicalResourceType resourceType)
    {
        switch (resourceType)
        {
            case PhysicalResourceType.FixedCrane:
            case PhysicalResourceType.MobileCrane:
                if (Kind != CapacityKind.Crane)
                    throw new InvalidOperationException("OperationalCapacity must be Crane-type for crane resources.");
                break;
            case PhysicalResourceType.Truck:
                if (Kind != CapacityKind.Truck)
                    throw new InvalidOperationException("OperationalCapacity must be Truck-type for truck resources.");
                break;
            default:
                if (Kind != CapacityKind.Generic)
                    throw new InvalidOperationException("OperationalCapacity must be Generic for Other resource types.");
                break;
        }
    }

    public override bool Equals(object? obj)
    {
        if (obj is not OperationalCapacity other) return false;
        if (Kind != other.Kind) return false;

        return Kind switch
        {
            CapacityKind.Generic => GenericValue == other.GenericValue,
            CapacityKind.Crane => Math.Abs((ContainersPerHour ?? 0) - (other.ContainersPerHour ?? 0)) < 1e-6,
            CapacityKind.Truck => (ContainersPerTrip == other.ContainersPerTrip) &&
                                  Math.Abs((AverageSpeedKmph ?? 0) - (other.AverageSpeedKmph ?? 0)) < 1e-6,
            _ => false
        };
    }

    public override int GetHashCode()
    {
        unchecked
        {
            var hash = 17;
            hash = hash * 23 + Kind.GetHashCode();
            hash = hash * 23 + (GenericValue ?? 0).GetHashCode();
            hash = hash * 23 + (ContainersPerHour ?? 0).GetHashCode();
            hash = hash * 23 + (ContainersPerTrip ?? 0).GetHashCode();
            hash = hash * 23 + (AverageSpeedKmph ?? 0).GetHashCode();
            return hash;
        }
    }

    public override string ToString()
    {
        return Kind switch
        {
            CapacityKind.Crane => ContainersPerHour.HasValue ? $"Crane: {ContainersPerHour.Value} containers/hour" : "Crane: <unset>",
            CapacityKind.Truck => (ContainersPerTrip.HasValue && AverageSpeedKmph.HasValue) ? $"Truck: {ContainersPerTrip.Value} containers/trip @ {AverageSpeedKmph.Value} km/h" : "Truck: <unset>",
            _ => GenericValue.HasValue ? $"Generic: {GenericValue.Value}" : "Generic: <unset>"
        };
    }
}
