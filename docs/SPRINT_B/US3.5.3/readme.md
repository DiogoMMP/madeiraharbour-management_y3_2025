# US 2.2.1

## 1. Context

The purpose of this task is to enable Port Authority Officers to consistently classify vessels by defining vessel 
types with attributes such as name, description, capacity, and operational constraints. This ensures proper 
management and reference of vessels throughout the system. This task is part of Sprint A and is being implemented 
for the first time.

### 1.1 List of issues

Analysis: ✅ Done

Design: ✅ Done

Implement: ✅ Done

Test: ✅ Done

## 2. Requirements

**As** a Port Authority Officer,

**I want** to create and update vessel types,

**So that** vessels can be classified consistently and operational constraints are defined.

### Acceptance Criteria

* ***AC01***: Vessel types must include attributes such as name, description, capacity, and operational 
constraints (e.g.: maximum number of rows, bays, and tiers).
* ***AC02***: Vessel types must be available for reference when registering vessel records.
* ***AC03***: Vessel types must be searchable and filterable by name and description.

### Dependencies

None.

## 3. Analysis

In the scope of US2.2.1, this functionality enables the creation and update of vessel types, ensuring that vessels 
can be consistently classified and their operational constraints properly defined. The validation process guarantees 
that all attributes comply with the system rules and that vessel types are ready for use when registering vessel records.

The `VesselType` aggregate encapsulates all the relevant information required to define a vessel type within the 
port system. For this user story, the focus is on the value objects associated with `VesselType`, including 
`VesselTypeName`, `Description`, `Capacity`, `Rows`, `Bays`, `Tiers`, and `Size`. These value objects ensure that each 
vessel type carries a complete and consistent set of operational data, reflecting real-world constraints.

The following domain model represents all the relevant entities and value objects involved in vessel type definition 
and their association with vessels and docks:

![Domain Model - Vessel and VesselType Aggregate](../../global_artifacts/analysis/images/1.8_vessel.svg)

## 4. Design

### Level 1 – Process View

This functionality allows the Port Authority Officer to create or update vessel types, with the system providing a 
structured interface and ensuring data consistency.

The process begins when the Port Authority Officer initiates a request through the system interface. The UI responds by 
displaying the vessel type creation/update form, prompting the officer to provide all required attributes: name, 
description, capacity, and operational constraints (rows, bays, tiers).

After completing the form, the Officer submits it through the UI, which forwards the information to the system backend. 
The system validates the input, ensuring completeness and adherence to expected formats. If the data passes validation, 
the system records the new vessel type or applies the requested updates to the existing record in the database.

Once the operation is successfully completed, the system sends a confirmation back to the UI, which then informs the 
Port Authority Officer that the vessel type has been created or updated successfully.

This process ensures that vessel type information remains accurate and standardized, supporting subsequent operations 
such as vessel registration and visit notifications.

![Level 1 - Process View US2.2.1](images/level1_process_view_us2.2.1.svg)

### Level 2 – Process View

This section gives a concise sequence-level view (UI ↔ Backend) that mirrors the Level 1 process but lists the 
interaction steps clearly.

1. Officer opens the Create/Update Vessel Type UI.
2. UI asks whether to Create or Update.
   - If Update: UI requests the Vessel Type name and issues GET /api/VesselType/Get_VesselType_to_Update/{name}; 
if found the form is populated, otherwise a not-found message is shown.
3. UI displays the creation/update form (blank for Create or populated for Update).
4. Officer fills the form and submits it.
   - Create: POST /api/VesselType/Create_VesselType
   - Update: PUT /api/VesselType/Update_VesselType/{originalName}
5. Backend validates input (name rules, numeric ranges, uniqueness). On validation failure it returns 400 with 
error details.
6. If validation passes, Backend persists the Vessel Type (or updates it) and returns 201 Created (Create) or 
200 OK (Update).
7. UI shows success or the returned errors to the Officer.

Postconditions

- On success: Vessel Type is stored and available for use.
- On failure: no change is applied and the UI displays actionable error messages.

![Level 2 - Process View US2.2.1](images/level2_process_view_us2.2.1.svg)

### Level 3 – Process View

This level describes the internal component interactions and responsibilities that implement the create/update 
Vessel Type flow (API → Controller → Service → Repository → Database).

1. Client/UI sends HTTP request to Backend API (POST for Create, PUT for Update, or GET to load existing data).
2. API routing forwards request to the `VesselTypeController`.
3. Controller is responsible for request model binding and basic validation; it converts incoming `VesselTypeDTO` 
into domain-friendly objects and calls the `VesselTypeService`.
4. `VesselTypeService` contains business rules (name validation, uniqueness checks, domain invariants) and 
orchestrates transactions. It may call value object constructors and domain methods.
5. Service delegates persistence to `VesselTypeRepository` which uses EF Core to query or save entities. 
Repository handles mapping between domain models and EF entities and ensures the DbContext is used per-request 
(no concurrent operations on the same context).
6. The Repository executes database operations; on success it returns DTOs or confirmation values to the Service.
7. Service returns the result to the Controller which maps it to an HTTP response:
   - Success: 201 Created (Create) or 200 OK (Update) with VesselTypeDTO
   - Validation failure: 400 Bad Request with details
   - Not found (on GET/Update when original name missing): 404 Not Found
   - Conflict (uniqueness): 409 Conflict
   - Unexpected errors: 500 Internal Server Error

Postconditions

- On success: domain entity persisted and a DTO is returned to the client.
- On failure: no partial changes remain and the API returns the appropriate error code.

![Level 3 - Process View US2.2.1](images/level3_process_view_us2.2.1.svg)

### Level 4 – Process View

This level shows the runtime and deployment boundaries for the create/update Vessel Type flow: where components run, 
external dependencies, and network/infra considerations.

- Runtime placement:
  - `WebApi` (ASP.NET Core) hosts the API, controllers and wiring to services and repositories.
  - `Application` contains service logic and DTO mapping.
  - `DataModel` contains EF Core entities, DbContext and repositories; the production DB is SQL Server 
(or other relational DB) while tests use the InMemory provider.
- Network and hosting:
  - API exposed over HTTPS (Kestrel/IIS/Container). Swagger is enabled for local exploration at /swagger.
  - Database is reachable from the API host; ensure connection string and migrations are configured in `appsettings.json`
and startup.
- Operational concerns:
  - DbContext must be registered with scoped lifetime to avoid concurrent usage errors.
  - Value objects mapped via EF Core should be configured as owned types or explicitly marked to avoid "no primary key" 
errors.
  - Use DB migrations for schema changes and consider a health-check endpoint for monitoring DB connectivity.

Postconditions

- The API endpoints run in the chosen hosting environment and persist Vessel Types into the configured database.

![Level 4 - Process View US2.2.1](images/level4_process_view_us2.2.1.svg)

## 5. Implementation

The implementation of **US2.2.1** follows the repository's layered architecture (Domain / Application / DataModel / WebApi) 
and mirrors the Dock implementation patterns present in the project.

Key implementation details (concrete mapping to project artifacts):

- Application layer
  - `Application.Services.VesselTypeService` contains the business logic to create, update and query Vessel Types. It 
performs domain-level validations (e.g. `VesselTypeName` rules) and coordinates repository calls.
  - The service methods follow the existing pattern used in `DockService`: return shapes include a success flag, an 
optional DTO on success, and a list of error messages on failure (e.g. `(bool IsSuccess, VesselTypeDTO? VesselType, 
List<string> ErrorMessages)` for create; update uses an `out`/passed-in list of error messages in current implementations).

- Transport layer (DTO)
  - `DataModel.DTO.VesselTypeDTO` defines the fields exchanged between API and application (VesselTypeName, Description, 
Capacity, Rows, Bays, Tiers, etc.). DTO helpers are used to convert between domain and persistence models.

- Presentation layer (API)
  - `Api.routes.VesselTypeController` exposes the REST endpoints used by the UI or HTTP clients. Implemented endpoints 
in the project include (names taken from actual routes):
    - POST `/api/VesselType/Create_VesselType` -> create a new Vessel Type
    - PUT `/api/VesselType/Update_VesselType/{originalName}` -> update an existing Vessel Type
    - GET `/api/VesselType/Get_VesselType_to_Update/{vesselTypeName}` -> get Vessel Type by name for updating
    - GET `/api/VesselType/Get_VesselType_With_Name/{vesselTypeName}` -> get Vessel Type by name (read)
    - GET `/api/VesselType/VesselType_With_Description/{description}` -> get by description
    - GET `/api/VesselType` -> get all Vessel Types

- Persistence and repositories
  - `DataModel.Repository.VesselTypeRepository` implements data access using EF Core and maps between domain models and 
persistence data models (`VesselTypeDataModel`).
  - The repository ensures the `DbContext` is used with a scoped lifetime per request; repositories follow the same 
patterns as `DockRepository` (map domain -> data model -> save -> map back).

- Dependency Injection and Program configuration
  - Repositories and services are registered in `Program.cs` (e.g. `services.AddScoped<IVesselTypeRepository, 
VesselTypeRepository>(); services.AddScoped<IVesselTypeService, VesselTypeService>();`).
  - EF Core `DatabaseContext` is registered with a scoped lifetime; in development the app falls back to InMemory 
provider when a relational DB can't be created (this is why tests use the InMemory provider).

- Value objects and EF mapping notes
  - Value objects used by VesselType (for example `Size`/`Depth` or other small types) must be mapped correctly in EF 
Core. If a type is not an entity and has no key, configure it as an owned type (preferred) or explicitly use `HasNoKey` 
in `OnModelCreating` for query types. This avoids errors like "The entity type 'Depth' requires a primary key to be 
defined". The Dock implementation shows how to resolve these mapping choices — follow the same pattern.

- Validation and error handling
  - Business validation is enforced in the service layer (server-side). Controller-level validation (model binding) is 
present; service-level checks handle uniqueness and domain invariants. Errors are returned as 4xx responses with 
structured messages.

- Tests and examples
  - Unit tests for value objects and service behaviour live under `src/Domain/Domain.Tests` and 
`src/Application/Domain.Tests` respectively. Integration tests that exercise the full pipeline are in 
  - `src/WebApi/Integration/Tests` (see `VesselTypeControllerTest.cs`).

## 6. Integration / Demonstration

The Vessel Type create/update functionality is integrated into the backend API and registered in the DI container so 
the UI or any HTTP client can consume the REST endpoints. The integration pattern mirrors `DockController` wiring and usage.

Integration flow (concrete):

- `VesselTypeController` receives HTTP requests and delegates operations to `VesselTypeService`.
- `VesselTypeService` performs validations (name format and uniqueness) and uses `VesselTypeRepository` for persistence.
- `VesselTypeRepository` maps domain -> data model and persists changes via EF Core `DatabaseContext`.

How to run and test locally (quick demo):

1. Start the application in development mode (from project root):

2. Open Swagger UI: https://localhost:{port}/swagger to test endpoints interactively.

3. Create a Vessel Type (POST `/api/VesselType/Create_VesselType`). Example payload (JSON):

```json
{
  "VesselTypeName": "Bulk Carrier",
  "Description": "Bulk cargo vessel",
  "Capacity": 1000,
  "Rows": 10,
  "Bays": 10,
  "Tiers": 10
}
```

- Expected response: `201 Created` with the created `VesselTypeDTO` on success; on validation errors expect `400 Bad 
Request` with error messages.

4. Update a Vessel Type (PUT `/api/VesselType/Update_VesselType/{originalName}`) with a similar payload. Expected 
response: `200 OK` with the updated DTO.

5. Use the GET endpoints to verify retrieval and filtering.

Notes about common issues and how the project handles them

- EF Core "no primary key" errors for value types: map value objects as owned types or configure them appropriately in 
`OnModelCreating` (see DataModel mappers and `DatabaseContext`).
- "A second operation was started on this context instance" concurrency exceptions: ensure DbContext is registered as 
scoped and avoid sharing repository instances across threads; repository methods should use async EF calls and not 
enumerate async sequences while calling other async repository methods on the same context.
- Tests: run the integration tests to exercise the full path and to validate that DI registration for repositories and 
services matches the expected lifetimes:

```powershell
dotnet test "LEI-SEM5-PI-2025-26-3DI-01.sln"
```

This Implementation and Integration documentation follows the Dock (US2.2.3) structure and maps directly to the 
concrete classes and patterns implemented in the project. It should help developers and QA exercise and extend the 
Vessel Type functionality consistently.

## 7. Observations

Implementation notes and sources used:

- Frameworks and libraries: ASP.NET Core (Web API), Entity Framework Core (relational providers + InMemory), and
  lightweight DDD patterns (entities, value objects, repositories).
- Architecture: Onion Architecture.