# US 2.2.2

## 1. Context

The purpose of this task is to enable Port Authority Officers to register and update vessel records so that valid vessels can be referenced in visit notifications. Each vessel must have essential attributes such as IMO number, vessel name, vessel type, and operator/owner. This task is part of Sprint B and is being implemented for the first time.

### 1.1 List of issues

Analysis: ✅ Done  
Design: ✅ Done  
Implement: ✅ Done  
Test: ✅ Done

## 2. Requirements

**As** a Port Authority Officer,  
**I want** to create and update vessel records,  
**So that** vessels can be referenced accurately in visit notifications.

### Acceptance Criteria

* ***AC01***: Each vessel record must include key attributes: IMO number, vessel name, vessel type, and operator/owner.
* ***AC02***: The system must validate that the IMO number follows the official format (seven digits with a check digit); invalid IMO numbers are rejected.
* ***AC03***: Vessel records must be searchable by IMO number, vessel name, or operator/owner.

### Dependencies

* VesselType must exist for reference when creating a vessel.
* ShippingAgent must exist as the operator/owner.

## 3. Analysis

This functionality allows Port Authority Officers to maintain accurate vessel records for operational purposes.

The `Vessel` aggregate encapsulates all relevant vessel information. Key value objects include:

* `IMO` – the official vessel identifier, validated according to international standards.
* `Name` – vessel name.
* `Size` – physical dimensions or capacity of the vessel.

Vessels are associated with:

* `VesselType` – defines operational and classification information.
* `Dock` – optional assignment for operational tracking.
* `ShippingAgent` – identifies the vessel’s operator or owner.

The domain model ensures each vessel is uniquely identified and linked to its type and operator.
![Domain Model - Vessel and VesselType Aggregate](../../global_artifacts/analysis/images/1.8_vessel.svg)

## 4. Design

### Level 1 – Process View

The process begins when the Port Authority Officer initiates a request to register or update a vessel. The system presents a form for vessel details including IMO number, name, type, size, and operator. Upon submission, the system validates the IMO number and required fields. Valid entries are persisted in the database; the officer receives confirmation of success.

Postconditions:

* On success: Vessel record is created or updated and ready for reference in visit notifications.
* On failure: Validation errors are returned; no partial data is saved.
![Level 1 - Process View US2.2.2](images/level1_process_view_us2.2.2.svg)

### Level 2 – Process View

Sequence-level view of UI ↔ Backend interaction:

1. Officer opens the Create/Update Vessel UI.
2. UI determines whether the operation is Create or Update.
    - Update: UI requests existing vessel by IMO via GET `/api/Vessel/GetVesselByIMO/{imo}`.
3. UI displays the form (blank for create, populated for update).
4. Officer submits the form:
    - Create: POST `/api/Vessel/CreateVessel`
    - Update: PUT `/api/Vessel/UpdateVessel/{imo}`
5. Backend validates the IMO number format, required fields, and uniqueness.
6. If validation passes, the backend persists the vessel or updates it.
7. UI receives success confirmation or validation errors.

Postconditions:

* Success: Vessel record is stored and available for search.
* Failure: No changes are applied; errors are displayed.
  ![Level 2 - Process View US2.2.2](images/level2_process_view_us2.2.2.svg)

### Level 3 – Process View

Internal component interactions (API → Controller → Service → Repository → Database):

1. Client/UI sends HTTP request to Backend API (POST, PUT, or GET).
2. API routing forwards request to `VesselController`.
3. Controller maps the incoming `VesselDTO` to domain objects and calls `VesselService`.
4. `VesselService` performs validation, IMO check, and domain rules; converts DTO to domain entity.
5. Service delegates persistence to `VesselRepository`, which maps domain → data model and executes EF Core operations.
6. Repository persists or updates the `VesselModel` in the database.
7. Repository confirms persistence, and the Service returns the result to the Controller.
8. Controller returns HTTP response to UI:
    - 201 Created (Create)
    - 200 OK (Update)
    - 400 Bad Request (validation failure)
    - 404 Not Found (update missing)
    - 409 Conflict (duplicate IMO)
    - 500 Internal Server Error (unexpected errors)

Postconditions:

* Success: domain entity persisted; DTO returned.
* Failure: no partial data saved; proper HTTP code returned.
  ![Level 3 - Process View US2.2.3](images/level3_process_view_us2.2.3.svg)

### Level 4 – Process View

Runtime and deployment:

* `WebApi` hosts controllers and API endpoints.
* `Application` contains `VesselService` with validation and orchestration logic.
* `DataModel` contains EF Core entities and repositories; database may be SQL Server or InMemory (for tests).
* DbContext is registered with scoped lifetime to prevent concurrency issues.
* Value objects (IMO, Name, Size) are mapped as owned types or explicitly configured in EF Core.
* API exposed over HTTPS; Swagger available at `/swagger`.
* Postconditions: Vessel endpoints run correctly and persist data reliably.
  ![Level 4 - Process View US2.2.4](images/level4_process_view_us2.2.4.svg)

## 5. Implementation

The implementation follows the repository pattern and layered architecture (Domain / Application / DataModel / WebApi).

Key details:

- **Application Layer**:
    - `VesselService` contains validation for IMO number, ensures uniqueness, converts DTOs to domain entities, and orchestrates repository calls.
- **Transport Layer (DTO)**:
    - `VesselDTO` defines exchangeable fields: IMO, Name, Size, VesselTypeName, ShippingAgentId.
- **Presentation Layer (API)**:
    - `VesselController` exposes endpoints:
        - POST `/api/Vessel/CreateVessel`
        - PUT `/api/Vessel/UpdateVessel/{imo}`
        - GET `/api/Vessel/GetVesselByIMO/{imo}`
        - GET `/api/Vessel/SearchByName/{name}`
        - GET `/api/Vessel/SearchByOperator/{operator}`
- **Persistence**:
    - `VesselRepository` maps domain → data model → EF Core save/update.
    - Scoped DbContext ensures no concurrency conflicts.
- **Dependency Injection**:
    - Services and repositories registered in `Program.cs`.
- **Validation**:
    - Service layer enforces IMO format, uniqueness, required fields, and correct associations.
- **Tests**:
    - Unit tests for value objects and services.
    - Integration tests for full pipeline in `WebApi/Integration/Tests`.

## 6. Integration / Demonstration

- `VesselController` receives requests and calls `VesselService`.
- `VesselService` validates data and persists using `VesselRepository`.
- Repository maps domain → data model → database.

Example usage:

1. Start application in development mode.
2. Open Swagger UI: https://localhost:{port}/swagger.
3. Create a vessel:

```json
{
  "IMO": "1234567",
  "Name": "SS Explorer",
  "VesselTypeName": "Bulk Carrier",
  "ShippingAgentId": "SA001",
  "Size": 5000
}
```

- Expected response: `201 Created` with `VesselDTO`.
4. Update a vessel (PUT `/api/Vessel/UpdateVessel/1234567`).
- Expected response: `200 OK` with updated DTO.
5. Search vessels by IMO, name, or operator.

Notes:

- EF Core value object mapping must be configured to avoid primary key issues.
- Use scoped DbContext to prevent concurrency errors.
- Run tests with:

```powershell
dotnet test "LEI-SEM5-PI-2025-26-3DI-01.sln"
```

## 7. Observations

- Frameworks: ASP.NET Core, EF Core, InMemory provider, lightweight DDD patterns.
- Architecture: Onion Architecture.
- IMO validation ensures only valid vessels are registered.
- VesselType and ShippingAgent references enforce correct operational classification.