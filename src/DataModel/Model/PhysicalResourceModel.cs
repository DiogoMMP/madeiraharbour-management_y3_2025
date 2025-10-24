using System.Collections.Generic;
using System.ComponentModel.DataAnnotations;

namespace DataModel.Model;

public class PhysicalResourceModel
{
    // Add persistence id to align with the domain entity
    public long Id { get; set; }

    // Business identifier / code for the physical resource (e.g., "CR-001").
    // This should be unique and corresponds to the domain PhysicalResourceId value object.
    [MaxLength(20)]
    public string? PhysicalResourceId { get; set; }

    // Human-readable description
    [MaxLength(500)]
    public string? Description { get; set; }

    // Resource type (store enum as int)
    public int? ResourceType { get; set; }

    // Status (store enum as int)
    public int? Status { get; set; }

    // Setup time stored in seconds (system-wide canonical unit)
    public int? SetupSeconds { get; set; }

    // OperationalCapacity fields (option A: structured columns)
    //  - CapacityKind: 0 = Generic, 1 = Crane, 2 = Truck
    public int? CapacityKind { get; set; }

    // Generic capacity
    public int? GenericValue { get; set; }

    // Crane-specific
    public double? ContainersPerHour { get; set; }

    // Truck-specific
    public int? ContainersPerTrip { get; set; }
    public double? AverageSpeedKmph { get; set; }

    // Assigned relationships (foreign keys to other models)
    public long? AssignedDockId { get; set; }
    public long? AssignedStorageAreaId { get; set; }

    // Qualifications: simple collection of qualification data models (join table recommended for real schema)
    public List<QualificationDataModel>? Qualifications { get; set; } = new List<QualificationDataModel>();

    // Timestamps (stored in UTC)
    public System.DateTime? CreatedAt { get; set; }
    public System.DateTime? UpdatedAt { get; set; }

}