namespace Domain.Model.PhysicalResource.Entities;

using System;
using System.Collections.Generic;
using System.ComponentModel.DataAnnotations;
using ValueObjects;
using Domain.Model.Qualification.Entities;
using Domain.Model.Dock.Entities;
using Domain.Model.StorageArea.Entities;
using Shared;

/// <summary>
/// Represents a physical resource used in port operations (cranes, trucks, etc.).
/// Mirrors the structure and style used by the <see cref="Domain.Model.Staff.Entities.Staff"/> entity.
/// </summary>
public class PhysicalResource
{
    /// <summary>
    /// For persistence only
    /// </summary>
    public long Id { get; set; }

    /// <summary>
    /// Unique alphanumeric code (business requirement).
    /// </summary>
    [Key]
    public PhysicalResourceId PhysicalResourceId { get; private set; } = null!;

    /// <summary>
    /// Human-readable description of the resource.
    /// </summary>
    public Description Description { get; private set; } = null!;

    /// <summary>
    /// Operational capacity (value object) depending on resource type.
    /// </summary>
    public OperationalCapacity OperationalCapacity { get; private set; } = null!;
    /// <summary>
    /// Current availability/status of the resource (Active, Inactive, UnderMaintenance, ...).
    /// </summary>
    public PhysicalResourceStatus PhysicalResourceStatus { get; private set; }

    /// <summary>
    /// Setup time (in minutes) required before the resource can start operations.
    /// </summary>
    public SetupTime SetupTime { get; private set; } = null!;

    /// <summary>
    /// Type of the physical resource (crane, truck, etc.).
    /// </summary>
    public PhysicalResourceType PhysicalResourceType { get; private set; }

    /// <summary>
    /// Optional operational window when the resource is available.
    /// </summary>
    public OperationalWindow? OperationalWindow { get; private set; }

    /// <summary>
    /// Dock assigned to this resource, if any.
    /// </summary>
    public Dock? AssignedDock { get; private set; }

    /// <summary>
    /// Storage area assigned to this resource, if any.
    /// </summary>
    public StorageArea? AssignedStorageArea { get; private set; }

    /// <summary>
    /// Qualifications required to operate this resource.
    /// </summary>
    public List<Qualification> QualificationsList { get; private set; } = new List<Qualification>();

    /// <summary>
    /// Creation and last-update timestamps (UTC). Nullable for legacy records.
    /// </summary>
    public DateTime? CreatedAt { get; set; }
    public DateTime? UpdatedAt { get; set; }

    /// <summary>
    /// Empty constructor for ORM tools
    /// </summary>
    public PhysicalResource() { }

    /// <summary>
    /// Creates a new PhysicalResource with required properties.
    /// </summary>
    public PhysicalResource(
        PhysicalResourceId physicalResourceId,
        Description description,
        OperationalCapacity operationalCapacity,
        PhysicalResourceType physicalResourceType,
        SetupTime? setupTime = null)
    {
        if (physicalResourceId == null) throw new ArgumentNullException(nameof(physicalResourceId));
        if (description == null) throw new ArgumentNullException(nameof(description));
        if (operationalCapacity == null) throw new ArgumentNullException(nameof(operationalCapacity));

        PhysicalResourceId = physicalResourceId;
        Description = description;
        OperationalCapacity = operationalCapacity;
        PhysicalResourceType = physicalResourceType;
        SetupTime = setupTime ?? new SetupTime(0);
        PhysicalResourceStatus = PhysicalResourceStatus.Active;
    }

    /// <summary>
    /// Assigns a dock to the resource and clears assigned storage area.
    /// </summary>
    public void AssignDock(Dock dock)
    {
        // Assign the provided dock. Do not clear AssignedStorageArea here —
        // a resource may be associated with both a dock and a storage area simultaneously.
        AssignedDock = dock;
    }

    /// <summary>
    /// Unassigns the dock.
    /// </summary>
    public void UnassignDock() => AssignedDock = null;

    /// <summary>
    /// Assigns a storage area to the resource and clears assigned dock.
    /// </summary>
    public void AssignStorageArea(StorageArea storageArea)
    {
        // Assign the provided storage area. Do not clear AssignedDock here —
        // a resource may be associated with both a dock and a storage area simultaneously.
        AssignedStorageArea = storageArea;
    }

    /// <summary>
    /// Unassigns the storage area.
    /// </summary>
    public void UnassignStorageArea() => AssignedStorageArea = null;

    /// <summary>
    /// Assigns the list of qualifications required for this resource.
    /// </summary>
    public void AssignQualifications(List<Qualification> qualifications)
    {
        QualificationsList = qualifications ?? throw new ArgumentNullException(nameof(qualifications));
    }

    /// <summary>
    /// Assigns a single qualification requirement.
    /// </summary>
    public void AssignQualification(Qualification qualification)
    {
        if (qualification == null) throw new ArgumentNullException(nameof(qualification));
        QualificationsList.Add(qualification);
    }

    /// <summary>
    /// Removes the provided qualifications from the resource requirements.
    /// </summary>
    public void UnassignQualifications(List<Qualification> qualificationsToRemove)
    {
        if (qualificationsToRemove == null) return;
        foreach (var q in qualificationsToRemove)
        {
            QualificationsList.Remove(q);
        }
    }

    /// <summary>
    /// Changes the status of the resource.
    /// </summary>
    public void ChangeStatus(PhysicalResourceStatus newStatus)
    {
        PhysicalResourceStatus = newStatus;
    }

    /// <summary>
    /// Changes the description.
    /// </summary>
    public void ChangeDescription(Description newDescription)
    {
        Description = newDescription ?? throw new ArgumentNullException(nameof(newDescription));
    }

    /// <summary>
    /// Changes the setup time.
    /// </summary>
    public void ChangeSetupTime(SetupTime newSetupTime)
    {
        SetupTime = newSetupTime ?? throw new ArgumentNullException(nameof(newSetupTime));
    }

    // Simple getters to mirror style used in Staff entity
    public PhysicalResourceId GetPhysicalResourceId() => PhysicalResourceId;
    public Description GetDescription() => Description;
    public OperationalCapacity GetOperationalCapacity() => OperationalCapacity;
    public PhysicalResourceStatus GetStatus() => PhysicalResourceStatus;
    public SetupTime GetSetupTime() => SetupTime;
    public PhysicalResourceType GetResourceType() => PhysicalResourceType;
    public OperationalWindow? GetOperationalWindow() => OperationalWindow;
    public Dock? GetAssignedDock() => AssignedDock;
    public StorageArea? GetAssignedStorageArea() => AssignedStorageArea;
    public List<Qualification> GetQualificationsList() => QualificationsList;

    // Timestamp accessors
    public DateTime? GetCreatedAt() => CreatedAt;
    public DateTime? GetUpdatedAt() => UpdatedAt;

    /// <summary>
    /// Assign an operational window to the resource.
    /// </summary>
    /// <param name="newOperationalWindow">The new operational window to assign.</param>
    public void AssignOperationalWindow(OperationalWindow newOperationalWindow)
    {
        OperationalWindow = newOperationalWindow;
    }

    /// <summary>
    /// Unassign the operational window from the resource.
    /// </summary>
    public void UnassignOperationalWindow()
    {
        OperationalWindow = null;
    }
}