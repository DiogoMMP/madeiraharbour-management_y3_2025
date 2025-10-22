# US 2.2.1

## 1. Context

The purpose of this task is to enable Port Authority Officers to register and update dock records, ensuring that the 
system accurately reflects the port’s docking capacity and infrastructure. This includes defining dock identifiers, 
locations, physical characteristics, and allowed vessel types. This task is part of Sprint A and is being implemented 
for the first time.

### 1.1 List of issues

Analysis: ✅ Done

Design: ✅ Done

Implement: ✅ Done

Test: ✅ Done

## 2. Requirements

**As a** Port Authority Officer,

**I want** to register and update docks,

**So that** docking capacity is accurately reflected.

### Acceptance Criteria

* ***AC01***: Attributes: unique ID, name/number, location, physical characteristics (length, depth, draft).
* ***AC02***: Specify allowed vessel types.
* ***AC03***: Searchable/filterable by name, vessel type, and location.

### Dependencies

* ***US221 – Create and Update Vessel Types***: The dock registration depends on the vessel types defined in this user 
story, as each dock must specify which vessel types are allowed to berth there.

### Client Clarifications

> **[Topic: 2.2.3 - Register and update docks](https://moodle.isep.ipp.pt/mod/forum/discuss.php?d=1084)**
>
> According to the client, all dock attributes may be updated except for the identifier. Additionally, every dock update 
> must be logged, recording who made the change and when, to comply with the system’s requirement that all user 
> interactions be auditable and traceable.

> **[Topic: US 2.2.3](https://moodle.isep.ipp.pt/mod/forum/discuss.php?d=856)**
>
> According to the client, the field `location` should be treated as free text, rather than a structured or geographic 
> coordinate-based attribute.

## 3. Analysis

In the scope of US 2.2.3, the focus is on the definition and maintenance of docks, ensuring that the system accurately 
represents the port’s berthing capacity and physical constraints. Each dock record captures essential structural 
information, which directly affects vessel assignment and scheduling operations in later stages of the system.

The `Dock` aggregate encapsulates all relevant information required to define a dock within the port. This aggregate 
represents a physical location where vessels can berth, and its characteristics determine which vessel types can 
operate there.

The `Dock` entity is composed of several value objects that describe its physical and operational properties:

* `DockId` and `DockName` uniquely identify the dock within the port.
* `Length`, `Depth`, and `MaxDraft` describe the dock’s physical dimensions, which constrain the types of vessels it 
can accommodate.
* `Location` captures the dock’s position within the port area, supporting spatial referencing and proximity-based 
operations.
* `DockDistance` represents the relative distance to other port facilities (e.g., storage areas), allowing for later 
optimization of logistics and planning.

Additionally, each dock maintains associations with one or more VesselType entities, defining which types of vessels 
are allowed to berth at that location. This relation ensures consistency between the port’s infrastructure and the 
operational characteristics of each vessel type.

The following domain model represents the entities and value objects involved in the dock definition and their 
relationships with other aggregates:

![Domain Model - Dock Aggregate](../../global_artifacts/analysis/images/1.4_dock.svg)

## 4. Design

### Level 1 – Process View

This functionality enables the Port Authority Officer to create and update docks within the system, ensuring that the 
port’s docking capacity and related attributes are accurately maintained.

The process starts when the Port Authority Officer initiates a request to create or update a dock. The system responds 
by displaying a dock creation/update form, prompting the officer to provide essential details such as the dock 
identifier, name/number, length, depth, maximum draft, location within the port, and the vessel types allowed to berth there.

Once the officer fills out and submits the form, the system validates the input, verifying completeness and the 
uniqueness of the dock identifier. If the validation is successful, the system records the dock information and returns 
a confirmation message to the officer.

This process ensures that all dock data is current and consistent, supporting subsequent planning, allocation, and 
operational decisions for vessel berthing at the port.

![Level 1 - Process View US2.2.3](images/level1_process_view_us2.2.3.svg)

### Level 2 - Process View

This detailed process view breaks down the creation and updating of docks into interactions between the Port Authority 
Officer, the system’s UI, and the backend services, providing a clearer picture of the internal flow.

The process begins when the Port Authority Officer requests to create or update a dock through the system interface. 
The Visualization (UI) component responds by presenting a dock creation/update form to the officer, capturing all 
necessary information such as the dock identifier, name, length, depth, maximum draft, location, and allowed vessel types.

After the officer fills out and submits the form, the UI sends the dock data to the Backend component. The backend 
validates the input, checking that all required fields are complete and that the dock identifier is unique. Upon 
successful validation, the backend stores or updates the dock information in the database.

Once the data is successfully recorded, the backend sends a confirmation message back to the UI, which in turn informs 
the Port Authority Officer that the dock creation or update has been completed successfully.

This level of process detail ensures a clear understanding of the interactions and responsibilities of each system 
component, supporting reliable and consistent dock management operations.

![Level 2 - Process View US2.2.3](images/level2_process_view_us2.2.3.svg)

### Level 3 - Process View

This level presents an internal system perspective of how a dock creation or update request is handled across backend 
components, ensuring that the data is correctly processed, validated, and persisted.

1. The process begins when an external component (e.g., front-end or integration layer) sends a request to the Backend 
API to create or update a dock.

2. The Backend API receives the request and forwards it to the appropriate Controller through an HTTP POST or PUT 
operation containing the dock data.

3. The Controller routes the request to the relevant backend logic, determining which service should handle the 
operation.

4. The Controller invokes the Service, passing along the dock data for processing.

5. The Service performs any necessary business validations and calls the Repository to persist or update the dock 
6. information.

6. The Repository interacts with the Database, executing the required operations to store or modify the dock record.

7. Once completed, the Database returns a confirmation or the updated dock data to the Repository.

8. The Repository passes this result back to the Service, which encapsulates the final business response.

9. The Service returns the processed result to the Controller.

10. The Controller sends a confirmation response to the Backend API, indicating the successful creation or update of 
the dock.

11. Finally, the Backend API confirms the operation’s completion to the requesting component.

12. This level emphasizes the interaction between backend layers — API, controller, service, repository, and 
database — ensuring that dock management operations follow a clear, reliable, and maintainable workflow.

![Level 3 - Process View US2.2.3](images/level3_process_view_us2.2.3.svg)

### Level 4 - Process View

This level provides a detailed view of the internal logic and data transformations that occur when a Port Authority 
Officer requests to create or update a dock. It shows how data flows through the backend layers — from the API down to 
the database — and how domain, DTO, and data model objects interact to ensure consistency, validation, and persistence.

1. The process begins when the external client sends a POST (create) or PUT (update) request containing a `DockDTO` to 
the Backend API.

2. The Backend API forwards the request to the `DockController`, which routes it to the appropriate endpoint handler 
based on the HTTP method and route.

3. The `DockController` calls the `DockService` to handle the business logic for creating or updating the dock.

4. Inside the `DockService`, initial validation occurs. In the current implementation this includes:
   - Validating the `DockId` format early (using `DockId.Create(...)`). If the format is invalid the service returns a
     friendly validation error and the operation is aborted.
   - Checking uniqueness for name and (when relevant) `DockId` by calling `IDockRepository` helper methods
     (`DockExistsName(...)` and `DockExistsDockId(...)`).

5. The `DockService` resolves referenced vessel types before domain construction: it queries `IVesselTypeRepository`
   to obtain the available `VesselType` entities and filters them according to the names provided in the `DockDTO`.
   This ensures the domain `Dock` is constructed with concrete `VesselType` entities rather than plain strings.

6. Once existence checks and vessel-type resolution are complete, the `DockService` converts the received `DockDTO` into a
   domain entity (`Dock`) using the DTO conversion helpers implemented in the project.

7. The `DockService` then calls the `DockRepository` again to persist the new entity or update an existing one. The
   repository is responsible for mapping between the domain `Dock` and the persistence `DockDataModel` and for executing
   the DB operations. Concretely:

   * Add Dock (Register):
     - Repository maps domain -> data model using `DockMapper.ToDataModel(dock)`.
     - Repository persists the `DockDataModel` to the database (set/save) and commits the transaction.
     - Repository maps the persisted `DockDataModel` back to domain (e.g. `DockMapper.ToDomain(dockDataModel)`) and
       returns it to the service.

   * Update Dock:
     - Repository fetches existing `DockDataModel` (GetDockById) from DB.
     - Repository updates the fields of the `DockDataModel` based on the provided domain `Dock` (via `UpdateDataModel` or
       equivalent mapping helper).
     - Repository persists the change and commits (Change/save).
     - Repository maps the resulting `DockDataModel` back to domain and returns it to the service.

8. Important domain constraints and behaviours documented here (and enforced in the implementation):
   - `DockId` is immutable: the identifier is not changed by updates (the service validates any `dockDto.DockId` and
     rejects attempts to hijack another dock's identifier).
   - Update operations must be logged (who performed the update and when). This requirement is documented in the client
     clarifications and should be implemented by the service/repository via an audit trail (the current implementation
     records error messages and may be extended to store audit metadata on updates).

9. After persistence, if a new dock was created the `DockService` converts the resulting domain entity into a `DockDTO`
   (using `DockDTO.ToDTO(...)`) to prepare the final response.

10. The `DockService` returns a structured result to the controller. The current implementation returns a richer shape
    than a single boolean: for `Create` it returns a tuple `(bool IsSuccess, DockDTO? Dock, List<string> ErrorMessages)`;
    for `Update` it returns a `bool` and expects an `errorMessages` list to be passed so the caller can inspect failures.

11. The `DockController` maps the service result into an HTTP response (e.g. 201 Created with the created DTO on
    success, or 4xx/5xx responses with error messages on failure) and returns it to the API client. The README/diagram
    shows the simplified shape `Response(IsSuccess, DockDTO?, Errors)`, which matches the actual tuple returned by the
    service.

This level highlights the internal transformations and the separation of responsibilities between Controller, Service,
Repository, and the data conversion layers. It also documents the extra implementation details (ID validation, vessel type
resolution, mapping helpers and the exact return shapes) so that the design text mirrors the code behaviour.

![Level 4 - Process View US2.2.3](images/level4_process_view_us2.2.3.svg)

## 5. Implementation

The implementation of **US2.2.3** follows the analysis and design from the previous sections and is organized according 
to the project's layered architecture (Domain / Application / DataModel / WebApi).

Key implementation details:

- Application layer: the `DockService` class contains the business logic to create, update and query docks.
- Transport layer (DTO): `DockDTO` defines the fields exchanged between API and application. It also provides converters 
used by the service and repository.
- Presentation layer (API): the `DockController` exposes the REST endpoints used by the UI or clients:
  - GET `api/dock` -> list all docks
  - GET `api/dock/{dockId}` -> get by DockId
  - GET `api/dock/name/{dockName}` -> get by name
  - GET `api/dock/vesselType/{vesselTypeName}` -> get by vessel type
  - GET `api/dock/location/{location}` -> get by location (free-text)
  - POST `api/dock` -> create a new dock
  - PUT `api/dock/update/{dockId}` -> update an existing dock
- Persistence and dependency injection: `IDockRepository` and its concrete implementation `DockRepository` are registered
in `Program.cs`.
- Dependencies: creating/updating a dock depends on existing vessel types. `DockService` uses `IVesselTypeRepository` 
to fetch `VesselType` entities that match the list of names provided in the `DockDTO`.

## 6. Integration / Demonstration

The dock registration and update functionality is integrated into the backend API and registered in the DI container in 
`Program.cs`, so the UI or any HTTP client can consume the REST endpoints exposed by `DockController`.

Integration flow:

- `DockController` receives HTTP requests and delegates operations to `DockService`.
- `DockService` performs validations (e.g., `DockId` format, uniqueness checks for name and id, DTO->Domain conversion) 
and uses `IDockRepository` for persistence.
- The repository implementation (`DockRepository`) maps between the `Dock` domain entity and the `DockDataModel` used 
by `DatabaseContext` and persists changes.

Demonstration steps (quick):

1. Open a terminal and start the application in development mode. You can use the provided script or run the API project 
directly.
2. Open the Swagger UI at `https://localhost:{port}/swagger` (Swagger is enabled in development in `Program.cs`) to test 
the REST endpoints interactively.
3. Create a new dock (POST `api/dock`) with a `DockDTO` JSON body. Minimal example payload:

```json
{
  "DockId": "D12345",
  "DockName": "North Quay 1",
  "Location": "Terminal Norte",
  "Length": 120.0,
  "Depth": 10.5,
  "MaxDraft": 9.5,
  "DockDistance": { "StorageA": 150.0 },
  "VesselTypes": [ "VT12345", "VT67890" ]
}
```

4. Inspect the HTTP response: on success the POST returns `201 Created` with the created DTO.
5. Update an existing dock using PUT `api/dock/update/{dockId}` with the `dockId` in the route and an updated `DockDTO` 
body. Note the service validates `DockId` format and uniqueness and will return errors if there are conflicts.
6. Query docks using GET endpoints (by id, name, vessel type, location) to validate filtering behaviour.

## 7. Observations

Implementation notes and sources used:

- Frameworks and libraries: ASP.NET Core (Web API), Entity Framework Core (relational providers + InMemory), and 
lightweight DDD patterns (entities, value objects, repositories).
- Architecture: Onion Architecture.