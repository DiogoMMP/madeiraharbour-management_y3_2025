using System.ComponentModel.DataAnnotations;
using System.Diagnostics;
using Domain.Model.PhysicalResource.ValueObjects;
using Domain.Model.PhysicalResource.Entities;

namespace DataModel.Model;

public class PhysicalResourceModel
{
    /// <summary>
    /// Parameterless constructor for ORM tools and serialization.
    /// </summary>
    public PhysicalResourceModel()
    {
        Qualifications = Qualifications ?? new List<QualificationDataModel>();
    }

    /// <summary>
    /// Convenience constructor to create a persistence model from a domain PhysicalResource.
    /// This mirrors the pattern used in QualificationDataModel and is defensive about missing/invalid VOs.
    /// </summary>
    /// <param name="physicalResource">Domain physical resource to convert.</param>
    public PhysicalResourceModel(PhysicalResource physicalResource) : this()
    {
        if (physicalResource == null) throw new ArgumentNullException(nameof(physicalResource));

        try { Id = physicalResource.Id; } catch (Exception ex) { Debug.WriteLine(ex.Message); }

        try { PhysicalResourceId = physicalResource.GetPhysicalResourceId().Value; } catch (Exception ex) { Debug.WriteLine(ex.Message); }
        try { Description = physicalResource.GetDescription().Value; } catch (Exception ex) { Debug.WriteLine(ex.Message); }
        try { ResourceType = (int)physicalResource.GetResourceType(); } catch (Exception ex) { Debug.WriteLine(ex.Message); }
        try { Status = (int)physicalResource.GetStatus(); } catch (Exception ex) { Debug.WriteLine(ex.Message); }
        try { SetupSeconds = physicalResource.GetSetupTime().Seconds; } catch (Exception ex) { Debug.WriteLine(ex.Message); }

        try
        {
            var oc = physicalResource.GetOperationalCapacity();
            CapacityKind = (int)oc.Kind;
            switch (oc.Kind)
            {
                case OperationalCapacity.CapacityKind.Crane:
                    ContainersPerHour = oc.ContainersPerHour;
                    break;
                case OperationalCapacity.CapacityKind.Truck:
                    ContainersPerTrip = oc.ContainersPerTrip;
                    AverageSpeedKmph = oc.AverageSpeedKmph;
                    break;
                default:
                    GenericValue = oc.GenericValue;
                    break;
            }
        }
        catch (Exception ex) { Debug.WriteLine(ex.Message); }

        try
        {
            var dock = physicalResource.GetAssignedDock();
            if (dock != null)
                AssignedDockName = dock.GetDockName().Value;
            try { AssignedDockId = physicalResource.GetAssignedDock()?.Id; } catch (Exception) { AssignedDockId = null; }
        }
        catch (Exception ex) { Debug.WriteLine(ex.Message); }
        try { AssignedStorageAreaId = physicalResource.GetAssignedStorageArea()?.Id; } catch (Exception ex) { Debug.WriteLine(ex.Message); }

        try
        {
            var qlist = physicalResource.GetQualificationsList();
            if (qlist != null && qlist.Any())
            {
                Qualifications = qlist.Select(q => new QualificationDataModel(q)).ToList();
            }
        }
        catch (Exception ex) { Debug.WriteLine(ex.Message); }

        try { CreatedAt = physicalResource.CreatedAt; } catch (Exception ex) { Debug.WriteLine(ex.Message); }
        try { UpdatedAt = physicalResource.UpdatedAt; } catch (Exception ex) { Debug.WriteLine(ex.Message); }

        // Operational window mapping: convert domain to dictionary format
        try
        {
            var op = physicalResource.GetOperationalWindow();
            if (op != null)
            {
                foreach (var kv in op.Schedule)
                {
                    var dayName = kv.Key.ToString();
                    var intervals = kv.Value;
                    if (intervals.Count == 0)
                    {
                        OperationalWindow[dayName] = "n/a";
                    }
                    else
                    {
                        var tokens = intervals.Select(iv => $"{iv.Start:hh\\:mm}-{iv.End:hh\\:mm}");
                        OperationalWindow[dayName] = string.Join(";", tokens);
                    }
                }
            }
        }
        catch (Exception ex) { Debug.WriteLine(ex.Message); }
    }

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

    // Assigned relationships (store dock by NAME now, not numeric FK)
    [MaxLength(100)]
    public string? AssignedDockName { get; set; }
    // New: store Assigned Dock numeric DB id similar to AssignedStorageAreaId (mirrors storage-area logic)
    public long? AssignedDockId { get; set; }
    public long? AssignedStorageAreaId { get; set; }

    // Qualifications: simple collection of qualification data models (join table recommended for real schema)
    public List<QualificationDataModel>? Qualifications { get; set; } = new List<QualificationDataModel>();

    // Operational window stored as a dictionary per-day (string->string) using the same format as StaffModel
    // Example: { "Monday": "07:00-12:00;13:00-17:00" } or "n/a" when there are no intervals for a day
    public Dictionary<string, string> OperationalWindow { get; set; } = new Dictionary<string, string>();

    // Timestamps (stored in UTC)
    public DateTime? CreatedAt { get; set; }
    public DateTime? UpdatedAt { get; set; }

}