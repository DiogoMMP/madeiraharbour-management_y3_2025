using Domain.Model.PhysicalResource.Entities;
using Domain.Model.PhysicalResource.ValueObjects;
using Domain.Model.Shared;

namespace Domain.Factories;

/// <summary>
/// Thin factory for creating <see cref="PhysicalResource"/> instances.
/// Follows the same style as <see cref="StaffFactory"/>: a single, focused method
/// that accepts already-created value objects and returns the domain entity.
/// The factory performs light validation (null checks) only; business rules belong
/// in services/repositories.
/// </summary>
public class PhysicalResourceFactory : IPhysicalResourceFactory
{
    /// <summary>
    /// Create a new <see cref="PhysicalResource"/> from fully constructed value objects.
    /// </summary>
    public PhysicalResource NewPhysicalResource(
        PhysicalResourceId physicalResourceId,
        Description description,
        OperationalCapacity operationalCapacity,
        PhysicalResourceType physicalResourceType,
        SetupTime? setupTime = null)
    {
        if (physicalResourceId == null) throw new ArgumentNullException(nameof(physicalResourceId));
        if (description == null) throw new ArgumentNullException(nameof(description));
        if (operationalCapacity == null) throw new ArgumentNullException(nameof(operationalCapacity));

        // Optional: validate compatibility between resource type and capacity kind to help callers.
        switch (physicalResourceType)
        {
            case PhysicalResourceType.FixedCrane:
            case PhysicalResourceType.MobileCrane:
                if (operationalCapacity.Kind != OperationalCapacity.CapacityKind.Crane)
                    throw new ArgumentException("OperationalCapacity must be Crane-type for crane resources.", nameof(operationalCapacity));
                break;
            case PhysicalResourceType.Truck:
                if (operationalCapacity.Kind != OperationalCapacity.CapacityKind.Truck)
                    throw new ArgumentException("OperationalCapacity must be Truck-type for truck resources.", nameof(operationalCapacity));
                break;
            case PhysicalResourceType.Other:
                if (operationalCapacity.Kind != OperationalCapacity.CapacityKind.Generic)
                    throw new ArgumentException("OperationalCapacity should be Generic for Other resource types.", nameof(operationalCapacity));
                break;
        }

        return new PhysicalResource(physicalResourceId, description, operationalCapacity, physicalResourceType, setupTime);
    }
}