using Domain.Model.PhysicalResource.Entities;
using Domain.Model.PhysicalResource.ValueObjects;
using Domain.Model.Shared;

namespace Domain.Factories;

/// <summary>
/// Factory interface for creating <see cref="PhysicalResource"/> instances.
/// This follows the simple style used by `IStaffFactory` (single, focused method).
/// </summary>
public interface IPhysicalResourceFactory
{
    /// <summary>
    /// Create a new <see cref="PhysicalResource"/> from fully constructed value objects.
    /// The factory is thin: it composes the domain entity from provided value objects and
    /// performs light validation (null checks). Business rules (e.g. uniqueness) belong in services/repositories.
    /// </summary>
    PhysicalResource NewPhysicalResource(
        PhysicalResourceId physicalResourceId,
        Description description,
        OperationalCapacity operationalCapacity,
        PhysicalResourceType physicalResourceType,
        SetupTime? setupTime = null);
}