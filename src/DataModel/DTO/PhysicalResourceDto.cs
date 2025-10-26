namespace DataModel.DTO;

/*
  Notes on DTO usage for PhysicalResource:

  - PhysicalResourceDto: response DTO returned to clients. Contains read-only and server-managed
    fields such as `Id`, `CreatedAt`, `UpdatedAt` and resolved relationship representations
    (e.g. `AssignedDockName`, `AssignedStorageAreaId` as business identifiers). This DTO is
    intended for API responses only and should *not* be used as the request payload for create/update.

  - PhysicalResourceCreateDto: DTO intended for create requests. It contains the fields a client
    may supply to create a new PhysicalResource. `PhysicalResourceId` is required for creation.
    Clients supply business identifiers for associations (e.g. `AssignedDockName` and
    `AssignedStorageAreaId` as storage-area business id like "SA12345"). The server will resolve
    these identifiers to domain objects during creation.

  - PhysicalResourceUpdateDto: DTO intended for update requests. It contains only the
    fields that may be changed. Fields are typically nullable to allow partial updates; the
    service layer decides what a null means (no change vs explicit clear).

  Rationale:
    - Keeping separate DTOs makes intent explicit and avoids accidental client changes to
      server-managed fields (timestamps, internal numeric IDs).
*/

public class OperationalCapacityDto
{
    public string? CapacityKind { get; set; }
    public int? GenericValue { get; set; }
    public double? ContainersPerHour { get; set; }
    public int? ContainersPerTrip { get; set; }
    public double? AverageSpeedKmph { get; set; }
}

/// <summary>
/// DTO returned by the API when reading a PhysicalResource.
/// - Contains server-managed values (Id, CreatedAt, UpdatedAt).
/// - Relationship fields are presented as business identifiers (dock name, storage-area code).
/// </summary>
public class PhysicalResourceDto
{
    // Business identifier (code) — always returned for existing resources.
    public string PhysicalResourceId { get; set; } = string.Empty;

    // Internal DB id (optional) — server-managed, do not accept this from clients on create/update.
    public long? Id { get; set; }

    // Allowed for both responses and requests, but in responses will always be non-null for created resources.
    public string? Description { get; set; }

    // Type & status as strings for easy JSON (responses).
    public string? PhysicalResourceType { get; set; }
    public string? PhysicalResourceStatus { get; set; }
    
    // Setup time exposed to clients in minutes (human-friendly). Use seconds internally in the domain/persistence.
    public double? SetupMinutes { get; set; }

    // Operational capacity object used in both requests and responses.
    public OperationalCapacityDto? OperationalCapacity { get; set; }

    // Operational window representation as a per-day dictionary (e.g. { "Monday": "07:00-12:00;13:00-17:00" })
    public Dictionary<string, string> OperationalWindow { get; set; } = new Dictionary<string, string>();

    // Return the dock name in the API response. On create/update clients should send AssignedDockName (dock business name) in the create/update DTO.
    public string? AssignedDockName { get; set; }

    // Return the business storage area identifier (e.g. "SA12345") in the API response.
    public string? AssignedStorageAreaId { get; set; }

    // Qualifications required (ids) - response contains resolved qualification names/ids.
    public List<string>? Qualifications { get; set; }

    // Optional timestamps (server-managed) — do not accept these from clients when creating/updating.
    public DateTime? CreatedAt { get; set; }
    public DateTime? UpdatedAt { get; set; }

    public PhysicalResourceDto() { }

    public PhysicalResourceDto(string id, string? description = null)
    {
        PhysicalResourceId = id;
        Description = description;
    }
}

/// <summary>
/// DTO used for creation requests. Required: PhysicalResourceId.
/// Clients should NOT set server-managed fields like `Id`, `CreatedAt`, or `UpdatedAt` here.
/// Associations should be provided as business identifiers (dock name, storage-area code).
/// </summary>
public class PhysicalResourceCreateDto
{
    // Required by the service when creating a resource.
    public string PhysicalResourceId { get; set; } = string.Empty; // required
    public string? Description { get; set; }

    public string? PhysicalResourceType { get; set; }

    // Setup in minutes for user-friendliness
    public double? SetupMinutes { get; set; }

    // Allow clients to send a nested operationalCapacity object (swagger UI often does this)
    public OperationalCapacityDto? OperationalCapacity { get; set; }

    // Operational window accepted on create as the same per-day dictionary format used in responses
    public Dictionary<string, string>? OperationalWindow { get; set; }

    // Assignments - accept dock by business name
    public string? AssignedDockName { get; set; }

    // Accept storage area business identifier (string) instead of DB numeric id to align with API ergonomics
    // Example: "SA12345" — the service will resolve it to the numeric FK before persisting.
    public string? AssignedStorageAreaId { get; set; }

    // Qualifications required (names) - convert to domain qualifications server-side
    public List<string>? QualificationsNames { get; set; }
}

/// <summary>
/// DTO used for update requests. Fields are optional so partial updates are possible.
/// The service layer determines how to interpret nulls (no-change vs explicit clear).
/// </summary>
public class PhysicalResourceUpdateDto
{
    // Mutable fields for update operations
    public string? Description { get; set; }
    public string? PhysicalResourceType { get; set; }
    public double? SetupMinutes { get; set; }

    // Accept nested operationalCapacity object on update as well
    public OperationalCapacityDto? OperationalCapacity { get; set; }

    // Operational window accepted on update (partial updates supported)
    public Dictionary<string, string>? OperationalWindow { get; set; }

    // Accept dock by name on update
    public string? AssignedDockName { get; set; }

    // Accept storage area business identifier (string) instead of DB numeric id
    public string? AssignedStorageAreaId { get; set; }
    public List<string>? Qualifications { get; set; }
}