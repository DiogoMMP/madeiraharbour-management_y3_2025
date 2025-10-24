namespace DataModel.DTO;

public class OperationalCapacityDto
{
    public string? CapacityKind { get; set; }
    public int? GenericValue { get; set; }
    public double? ContainersPerHour { get; set; }
    public int? ContainersPerTrip { get; set; }
    public double? AverageSpeedKmph { get; set; }
}

public class PhysicalResourceDto
{
    // Business identifier (code)
    public string PhysicalResourceId { get; set; } = string.Empty;

    // Internal DB id (optional)
    public long? Id { get; set; }

    public string? Description { get; set; }

    // Type & status as strings for easy JSON
    public string? PhysicalResourceType { get; set; }
    public string? PhysicalResourceStatus { get; set; }

    // Setup time exposed to clients in minutes (human-friendly). Use seconds internally.
    public double? SetupMinutes { get; set; }

    // Operational capacity object
    public OperationalCapacityDto? OperationalCapacity { get; set; }

    // Assignments
    public long? AssignedDockId { get; set; }
    public long? AssignedStorageAreaId { get; set; }

    // Qualifications required (ids)
    public List<string>? QualificationIds { get; set; }

    // Optional timestamps
    public DateTime? CreatedAt { get; set; }
    public DateTime? UpdatedAt { get; set; }

    public PhysicalResourceDto() { }

    public PhysicalResourceDto(string id, string? description = null)
    {
        PhysicalResourceId = id;
        Description = description;
    }
}

public class PhysicalResourceCreateDto
{
    public string PhysicalResourceId { get; set; } = string.Empty; // required
    public string? Description { get; set; }

    public string? PhysicalResourceType { get; set; }

    // Setup in minutes for user-friendliness
    public double? SetupMinutes { get; set; }

    // Operational capacity fields (client may provide the appropriate ones for the type)
    public string? CapacityKind { get; set; }
    public int? GenericValue { get; set; }
    public double? ContainersPerHour { get; set; }
    public int? ContainersPerTrip { get; set; }
    public double? AverageSpeedKmph { get; set; }

    // Assignments
    public long? AssignedDockId { get; set; }
    public long? AssignedStorageAreaId { get; set; }

    // Qualifications required (ids)
    public List<string>? QualificationIds { get; set; }
}

public class PhysicalResourceUpdateDto
{
    // For update we do not include PhysicalResourceId for immutability; controller sends path param
    public string? Description { get; set; }
    public string? PhysicalResourceType { get; set; }
    public double? SetupMinutes { get; set; }

    public string? CapacityKind { get; set; }
    public int? GenericValue { get; set; }
    public double? ContainersPerHour { get; set; }
    public int? ContainersPerTrip { get; set; }
    public double? AverageSpeedKmph { get; set; }

    public long? AssignedDockId { get; set; }
    public long? AssignedStorageAreaId { get; set; }
    public List<string>? QualificationIds { get; set; }
}