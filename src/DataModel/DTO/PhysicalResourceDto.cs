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
    // Changed to use dock NAME for association instead of numeric DB id
    public string? AssignedDockName { get; set; }
    public long? AssignedStorageAreaId { get; set; }

    // Qualifications required (ids)
    public List<string>? Qualifications { get; set; }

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

    // Remove duplicate top-level operational capacity fields. Clients should provide a single
    // nested `OperationalCapacity` object (Swagger UI will show that) instead of repeating fields at the top.
    // public string? CapacityKind { get; set; }
    // public int? GenericValue { get; set; }
    // public double? ContainersPerHour { get; set; }
    // public int? ContainersPerTrip { get; set; }
    // public double? AverageSpeedKmph { get; set; }

    // Allow clients to send a nested operationalCapacity object (swagger UI often does this)
    public OperationalCapacityDto? OperationalCapacity { get; set; }

    // Assignments - accept dock by name now
    public string? AssignedDockName { get; set; }
    public long? AssignedStorageAreaId { get; set; }

    // Qualifications required (names) - changed schema per request
    public List<string>? QualificationsNames { get; set; }
}

public class PhysicalResourceUpdateDto
{
    // For update we do not include PhysicalResourceId for immutability; controller sends path param
    public string? Description { get; set; }
    public string? PhysicalResourceType { get; set; }
    public double? SetupMinutes { get; set; }

    // Remove duplicate top-level capacity fields; prefer nested OperationalCapacity
    // public string? CapacityKind { get; set; }
    // public int? GenericValue { get; set; }
    // public double? ContainersPerHour { get; set; }
    // public int? ContainersPerTrip { get; set; }
    // public double? AverageSpeedKmph { get; set; }

    // Accept nested operationalCapacity object on update as well
    public OperationalCapacityDto? OperationalCapacity { get; set; }

    // Accept dock by name on update
    public string? AssignedDockName { get; set; }
    public long? AssignedStorageAreaId { get; set; }
    public List<string>? Qualifications { get; set; }
}