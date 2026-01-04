# US 4.1.7 – Create VVE Record

## 1. Context

The purpose of this User Story is to enable the creation of Vessel Visit Execution (VVE) records when a vessel arrives at the port. This functionality is essential for logging the actual start of operations and ensuring that the port's logistics system accurately reflects real-time activities.


### 1.1 List of issues

Analysis: ✅ Done  
Design: ✅ Done  
Implement: ✅ Done  
Test: ✅ Done  

---

## 2. Requirements

**As** a Logistics Operator,  
**I want** to create a Vessel Visit Execution (VVE) record when a vessel arrives at the port,  
**So that** the actual start of operations can be logged and monitored. .  

### Acceptance Criteria

* ***AC01***  The REST API must allow creating a new VVE referencing an existing VVN.

* ***AC02*** Recorded fields must include vessel identifier, actual arrival time at the port, and creator user ID.

* ***AC03*** An automatic VVE identifier must be also assigned, whose pattern is like VVN IDs.

* ***AC04*** The SPA must easy the VVE creation using available VVN information.

* ***AC05*** Once created, the VVE must be marked as “In Progress.”

### Client Clarifications

[Ligação dos conceitos VVE e Operation Plan](https://moodle.isep.ipp.pt/mod/forum/discuss.php?d=2216)

> Relationship between VVE and VVN: A VVE (Vessel Voyage Execution) is always relative to a VVN. Therefore, the Operation Plan associated with a VVE is the one established for that respective VVN.

> Planned vs. Executed: The data regarding the actual execution of operations (VVE) is distinct from the planned data (Operation Plan). The system must handle discrepancies between the two.

> Example: A container unloading operation may be scheduled (Planned) to begin at 1:52 PM, but in practice (Execution), it only begins at 2:01 PM, resulting in a recorded delay.

### Dependencies

* * **US 2.2.3 – Create and update docks**
* * **US 2.2.8 – Create Vessel Visit Notification**

---

## 3. Analysis

This User Story focuses on storing the Vessel Visit Executions. The goal of this
section is to describe, concisely and aligned with the PlantUML model, the structure of the `VesselVisitExecution` aggregate and
the value objects that compose it.

The `VesselVisitExecution` aggregate represents the Vessel Visit Notification (VVN) when it arrives to the dock. 
It contains the actual execution details of the vessel visit, including the operations performed, their statuses, and timestamps.

The diagram visually represents these relationships and should be used as the technical reference for implementation:

![Domain Model - Vessel Visit Execution Aggregate](../../global_artifacts/analysis/images/1.11_vessel_visit_execution.svg)

---

## 4. Design

### Level 1 – Process View

![Level 1 - Process View](images/level1_process_view_us4.1.7.svg)

### Level 2 – Process View

![Level 2 - Process View](images/level2_process_view_us4.1.7.svg)
 
### Level 3 – Process View Frontend

![Level 3 Frontend](../../SPRINT_C/US4.1.7/images/level3_process_view_us4.1.7_frontend.svg)

### Level 3 – Process View Backend

![Level 3 Backend](../../SPRINT_C/US4.1.7/images/level3_process_view_us4.1.7_backend.svg)

### Level 4 – Process View Frontend

![Level 4 Frontend](../../SPRINT_C/US4.1.7/images/level4_process_view_us4.1.7_frontend.svg)

### Level 4 – Process View Backend

![Level 4 Backend](../../SPRINT_C/US4.1.7/images/level4_process_view_us4.1.7_backend.svg)

---

## 5. Implementation

The implementation of **US 4.1.7** follows the analysis and design from the previous sections and is organized according
to the project's layered architecture. The system is split into two main components: a **Backend Node API** (Express.js +
TypeScript + MongoDB) and an **Angular SPA** (frontend).

### 5.1 Backend Implementation (Node.js API)

The backend follows a domain-driven design (DDD) architecture with clear separation of concerns across multiple layers.

#### Key Layers and Components

**1. Presentation Layer (API / Controller)**

- **File:** `Backend_node/src/controllers/VveController.ts`
- **Responsibility:** Handles HTTP request/response concerns and delegates business logic to services.
- **Key Methods:**
    - `createVve(req, res, next)` — POST `/api/vessel-visit-executions` — Creates a new VVE record when a vessel arrives.
      Validates VVN existence and approval status, extracts vessel IMO from VVN data, and captures authenticated user information.
    - `getVveById(req, res, next)` — GET `/api/vessel-visit-executions/:id` — Retrieves a specific VVE by its ID.
    - `getAllVves(req, res, next)` — GET `/api/vessel-visit-executions` — Lists all VVE records.
    - `getVvesByVvnId(req, res, next)` — GET `/api/vessel-visit-executions/by-vvn/:vvnId` — Retrieves all VVEs associated with a specific VVN.
    - `completeVve(req, res, next)` — PUT `/api/vessel-visit-executions/:id/complete` — Marks a VVE as completed.

**2. Application Layer (Service)**

- **File:** `Backend_node/src/services/VveService.ts`
- **Responsibility:** Encapsulates business logic, orchestrates domain operations and coordinates between mappers and
  repositories.
- **Key Methods:**
    - `createVve(vveInputDTO: IVveInputDTO): Promise<Result<IVveDTO>>` — Validates the input DTO (vvnId, vesselIMO, 
      arrivalTime, userId), converts it to a domain entity, persists it via repository and returns the saved DTO.
    - `getVveById(id: string): Promise<Result<IVveDTO>>` — Retrieves a VVE by its unique identifier.
    - `getAllVves(): Promise<Result<IVveDTO[]>>` — Returns all VVE records from the database.
    - `getVvesByVvnId(vvnId: string): Promise<Result<{ vvnId: string; count: number; data: IVveDTO[] }>>` — Retrieves all 
      VVEs associated with a specific VVN, returning both the VVN ID and the list of executions.
    - `updateVveStatus(id: string, status: string): Promise<Result<IVveDTO>>` — Updates the status of a VVE (e.g., from 
      "InProgress" to "Completed").
    - Business rules enforced: VVN must exist and be approved, vessel IMO must be present, automatic VVE ID generation 
      following the pattern `YYYY-APRAM-VVEnnnnnn`.

**3. Domain Layer**

- **File:** `Backend_node/src/domain/VesselVisitExecution/VesselVisitExecution.ts`
- **Responsibility:** Core business entity that encapsulates business rules and invariants for Vessel Visit Execution.
- **Key Entity:** `VesselVisitExecution`
    - Factory method: `VesselVisitExecution.create(props, id?)` validates invariants at construction time (vvnId, vesselIMO, 
      arrivalTime and userId are required).
    - Immutable ID once assigned.
    - Contains vessel visit execution details: VVN reference, vessel identifier (IMO), actual arrival time, creator user ID, 
      and execution status.
    - Default status is "InProgress" when created, can be updated to "Completed" or "Cancelled".
    - Ensures data integrity at the domain level before persistence.

**4. Mapping Layer**

- **File:** `Backend_node/src/mappers/VveMap.ts`
- **Responsibility:** Anti-corruption layer that isolates the domain from external concerns (DTOs, persistence schemas).
- **Key Methods:**
    - `toDomain(raw: IVvePersistence): VesselVisitExecution` — Converts persistence model to domain entity.
    - `toPersistence(vve: VesselVisitExecution): IVvePersistence` — Converts domain entity to MongoDB schema.
    - `toDTO(vve: VesselVisitExecution): IVveDTO` — Converts domain entity to DTO for API response.
    - Handles data transformation between layers, ensuring clean boundaries and testability.

**5. Persistence Layer (Repository)**

- **File:** `Backend_node/src/repos/VveRepo.ts`
- **Responsibility:** Abstracts database operations and handles ID generation strategy.
- **Key Methods:**
    - `save(vve: VesselVisitExecution): Promise<VesselVisitExecution>` — Persists the entity to MongoDB. If the entity has no
      ID, generates a new incremental ID using the pattern `YYYY-APRAM-VVEnnnnnn` (e.g., `2025-APRAM-VVE000001`).
    - `findById(id: string): Promise<VesselVisitExecution | null>` — Retrieves a VVE by its unique identifier.
    - `findAll(): Promise<VesselVisitExecution[]>` — Returns all VVE records.
    - `findByVvnId(vvnId: string): Promise<VesselVisitExecution[]>` — Finds all VVEs associated with a specific VVN.
    - `getNextId(): Promise<string>` — Queries the database for the current maximum sequence number for the year and
      increments it atomically.
    - ID generation uses `findOneAndUpdate` with `upsert: true` to handle concurrent writes safely.

**6. Data Transfer Objects (DTOs)**

- **File:** `Backend_node/src/dto/IVveDTO.ts`
- **DTOs Defined:**
    - `IVveDTO` — Complete Vessel Visit Execution structure exchanged with frontend, containing: vveId, vvnId, vesselIMO, 
      arrivalTime, userId, and status.
    - `IVveInputDTO` — Input DTO for creating a new VVE, containing: vvnId, vesselIMO, arrivalTime, userId, and optional status 
      (defaults to "InProgress").
    - `VveStatus` — Type alias defining valid status values: "InProgress", "Completed", "Cancelled".

**7. Routing and Middleware**

- **File:** `Backend_node/src/api/routes/vveRoute.ts`
- **Endpoints Registered:**
    - POST `/api/vessel-visit-executions` — Create a new VVE record when a vessel arrives (secured with `isAuth` + 
      `authorize` middleware, role: `LogisticsOperator`).
    - GET `/api/vessel-visit-executions/:id` — Retrieve a specific VVE by ID (secured).
    - GET `/api/vessel-visit-executions` — List all VVE records (secured).
    - GET `/api/vessel-visit-executions/by-vvn/:vvnId` — Query VVEs by VVN ID (secured).
    - PUT `/api/vessel-visit-executions/:id/complete` — Mark a VVE as completed (secured).
- **Middleware:**
    - `isAuth` — Validates JWT token from cookies/headers and extracts user information (currentUser.name or user.name).
    - `authorize([Role.LogisticsOperator, Role.Admin])` — Enforces role-based access control for VVE operations.

**8. Dependency Injection**

- **File:** `Backend_node/src/loaders/dependencyInjector.ts` (or similar DI setup)
- Services, repositories and mappers are registered in the TypeDI container for automatic injection.

### 5.2 Frontend Implementation (Angular SPA)

The frontend is structured around a feature-based architecture with clear separation of UI, state management and HTTP
communication.

#### Key Layers and Components

**1. Routing and Guards**

- **File:** `frontend/src/app/features/vessel_visit_execution/vessel_visit_execution.routes.ts`
- **Routes Defined:**
    - `` (default) → `VesselVisitExecutionListComponent` — Lists all VVE records with filtering capabilities.
    - `create` → `VesselVisitExecutionCreateComponent` — Form to create a new VVE record when a vessel arrives.
- **Guards:** Routes are protected by `RoleGuard` which verifies the user has the `LogisticsOperator` role before granting access.

**2. Presentation Layer (Components)**

- **Files:**
    - `frontend/src/app/features/vessel_visit_execution/list/vessel_visit_execution-list.component.ts` — Displays a table 
      of all VVE records with filters (VVE ID, Vessel IMO, Status) and actions (view details, mark as complete).
    - `frontend/src/app/features/vessel_visit_execution/create/vessel_visit_execution-create.component.ts` — Form component 
      that allows operators to create a new VVE by selecting an approved VVN and specifying the actual arrival time.
- **Responsibility:** Thin presentation controllers that handle user interactions (form submissions, filtering, button clicks) 
  and delegate business logic to services. Use Angular signals for reactive state management.

**3. HTTP Communication Layer (Service)**

- **File:** `frontend/src/app/features/vessel_visit_execution/data/vessel_visit_execution.service.ts`
- **Responsibility:** Abstracts HTTP calls to backend VVE APIs.
- **Key Methods:**
    - `createVve(createDto: CreateVveDTO): Observable<VveResponse>` — POST `/api/vessel-visit-executions` — Creates a new 
      VVE record.
    - `getAllVves(): Observable<VveListResponse>` — GET `/api/vessel-visit-executions` — Retrieves all VVE records.
    - `getVveById(id: string): Observable<VesselVisitExecutionDTO>` — GET `/api/vessel-visit-executions/:id` — Fetches a 
      specific VVE.
    - `getVvesByVvnId(vvnId: string): Observable<VvesByVvnResponse>` — GET `/api/vessel-visit-executions/by-vvn/:vvnId` — 
      Gets all VVEs for a specific VVN.
    - `completeVve(id: string): Observable<VveResponse>` — PUT `/api/vessel-visit-executions/:id/complete` — Marks a VVE 
      as completed.

**4. Data Transfer Objects (DTOs) and Models**

- **File:** `frontend/src/app/features/vessel_visit_execution/data/vessel_visit_execution.model.ts`
- **DTOs/Models Defined:**
    - `VesselVisitExecutionDTO` — Complete VVE structure with vveId, vvnId, vesselIMO, arrivalTime, userId, and status.
    - `CreateVveDTO` — Input DTO for creating a new VVE (vvnId, arrivalTime, optional status).
    - `VveStatus` — Type defining valid status values: "InProgress" | "Completed" | "Cancelled".
    - `VveListResponse` — Response wrapper for list operations (count, data array).
    - `VvesByVvnResponse` — Response for VVN-specific queries (vvnId, count, data array).
    - `VveResponse` — Response wrapper for create/update operations (message, data).

**5. UI Feedback Services**

- **NotificationService** — Displays toast notifications (success/error/info messages) to the user after VVE operations.
- **TranslationService** — Provides internationalization (i18n) support for multi-language deployments. All user-facing
  messages are translated using translation keys (e.g., `VVE.CREATE_SUCCESS`, `VVE.ERROR_LOAD_VVES`).

**6. Integration with VVN Service**

- **File:** `frontend/src/app/features/vessel_visit_notification/data/vessel_visit_notifications.service.ts`
- The VVE creation component integrates with the VVN service to:
    - Load all approved VVNs available for execution.
    - Extract vessel information (IMO, dates, dock assignment) to pre-fill the VVE creation form.
    - Validate that the selected VVN is approved before allowing VVE creation.

### 5.3 End-to-End Flow (Implementation Summary)

**VVE Creation Flow (When Vessel Arrives)**

1. **Load Approved VVNs:**
    - User navigates to VVE creation page in Angular SPA.
    - Component calls `VesselVisitNotificationsService.getAll()` to fetch all VVNs.
    - Service sends `GET /api/vessel-visit-notifications` to the C# backend.
    - Frontend filters VVNs to show only those with status "Approved".
    - User sees dropdown with approved VVNs (showing VVN ID, vessel name, and scheduled dates).

2. **Select VVN and Specify Arrival Time:**
    - User selects a VVN from the dropdown.
    - Component auto-populates form fields: vessel IMO (extracted from VVN), scheduled arrival date (from VVN).
    - User specifies the actual arrival time (defaults to current date/time).
    - Component validates form: VVN ID required, arrival time required.

3. **Submit VVE Creation:**
    - User clicks "Create VVE" button.
    - Component calls `VesselVisitExecutionService.createVve(createDto)`.
    - Service sends `POST /api/vessel-visit-executions` with payload: `{ vvnId, arrivalTime }`.
    - Request includes JWT token in cookie/headers for authentication.

4. **Backend Processing:**
    - **Middleware Layer:**
        - `isAuth` middleware validates JWT token and extracts user information (currentUser.name or user.name).
        - `authorize([LogisticsOperator, Admin])` middleware checks user role.
    - **Controller Layer:**
        - `VveController.createVve()` receives request.
        - Validates userName exists (extracted from token).
        - Validates vvnId and arrivalTime are provided.
        - Calls `VVNService.getAllVVNs()` to fetch VVNs from C# backend.
        - Validates VVN exists in the system.
        - Validates VVN status is "Approved".
        - Extracts `vesselIMO` from VVN data (vvn.imo or vvn.vesselIMO).
        - Builds `IVveInputDTO`: `{ vvnId, vesselIMO, arrivalTime, userId: userName, status: 'InProgress' }`.
    - **Service Layer:**
        - Controller delegates to `VveService.createVve(inputDTO)`.
        - Service validates input DTO fields.
        - Service calls `VveMap.toDomain()` to create domain entity.
        - Domain validates business rules (all required fields present).
        - Service calls `VveRepo.save(vve)`.
    - **Repository Layer:**
        - Repository checks if VVE has ID; if not, calls `getNextId()`.
        - `getNextId()` queries MongoDB for max sequence number for current year.
        - Generates new ID following pattern: `YYYY-APRAM-VVEnnnnnn` (e.g., `2025-APRAM-VVE000001`).
        - Uses atomic `findOneAndUpdate` with `upsert: true` to prevent ID collisions.
        - Repository calls `VveMap.toPersistence()` to convert domain entity to MongoDB schema.
        - Persists to MongoDB collection `vesselVisitExecutions`.
        - Repository calls `VveMap.toDomain()` to reconstruct entity with assigned ID.
    - **Response:**
        - Service calls `VveMap.toDTO()` and returns `Result.ok(IVveDTO)`.
        - Controller returns `201 Created` with persisted DTO: `{ message, data: { vveId, vvnId, vesselIMO, arrivalTime, userId, status } }`.

5. **Frontend Response Handling:**
    - Service receives 201 response with created VVE data.
    - Component calls `NotificationService.success()` with translated message: "VVE created successfully".
    - Component navigates to VVE list page using `Router.navigate(['/vessel-visit-executions'])`.
    - User sees the newly created VVE in the list with status "InProgress".

**VVE List and Filter Flow**

1. User navigates to VVE list page.
2. Component calls `VesselVisitExecutionService.getAllVves()`.
3. Service sends `GET /api/vessel-visit-executions` to backend.
4. Backend authenticates request, retrieves all VVEs from repository, and returns list.
5. Component displays VVEs in table with filters:
    - Filter by VVE ID (text search).
    - Filter by Vessel IMO (text search).
    - Filter by Status (dropdown: InProgress, Completed, Cancelled).
6. User can view details or mark VVE as completed using action buttons.

**VVE Completion Flow**

1. User clicks "Mark as Completed" button for a VVE.
2. Component calls `VesselVisitExecutionService.completeVve(vveId)`.
3. Service sends `PUT /api/vessel-visit-executions/:id/complete` to backend.
4. Backend updates VVE status to "Completed" via `VveService.updateVveStatus()`.
5. Repository persists the status change.
6. Frontend receives success response and updates UI.
7. VVE status in table changes from "InProgress" to "Completed".

### 5.4 Key Implementation Patterns and Techniques

**Backend:**
- **Domain-Driven Design (DDD):** Clear separation between domain entities (`VesselVisitExecution`), application services 
  (`VveService`), and infrastructure concerns (repositories, mappers).
- **Result Monad:** Service methods return `Result<T>` instead of throwing exceptions, allowing explicit error handling
  in the controller layer and maintaining functional error flow.
- **Mapper Pattern:** `VveMap` acts as an anti-corruption layer, isolating domain logic from DTO and persistence schemas,
  ensuring clean boundaries and testability.
- **Repository Pattern:** `VveRepo` abstracts MongoDB operations, allowing domain to remain persistence-agnostic and
  facilitating unit testing with mock repositories.
- **Incremental ID Generation:** Custom strategy (`YYYY-APRAM-VVEnnnnnn`) implemented in repository with atomic operations
  (`findOneAndUpdate` with `upsert: true`) to prevent ID collisions in concurrent scenarios.
- **Cross-Backend Validation:** VVE creation validates VVN existence and approval status by calling the C# backend API
  (`VVNService`), ensuring data consistency across the distributed system.
- **User Context Extraction:** Authenticated user information (userName) is extracted from JWT token via middleware
  (`isAuth`) and stored in the VVE record for audit trail purposes.
- **Middleware Pipeline:** `isAuth` + `authorize` ensure all endpoints are secured and enforce role-based access control
  (RBAC) for Logistics Operators and Admins.

**Frontend:**
- **Reactive Forms:** Angular `ReactiveFormsModule` for type-safe form validation and state management in VVE creation.
- **Angular Signals:** Modern reactive state management using signals for loading states, error messages, and data lists,
  providing better performance and change detection.
- **Separation of Concerns:** Components (presentation) → Service (HTTP communication) → Backend API, with clear
  responsibilities at each layer.
- **Lazy Loading:** Routes use Angular's `loadComponent` for code splitting and performance optimization.
- **Error Handling:** Comprehensive error handling in services with `catchError` operators in RxJS streams, displaying
  user-friendly notifications via `NotificationService`.
- **Internationalization (i18n):** All user-facing messages use `TranslationService` with translation keys for multi-language
  support (English, Portuguese, Spanish).
- **Type Safety:** Strict TypeScript typing throughout the frontend with interfaces for all DTOs, ensuring compile-time
  safety and IDE autocompletion.
- **Reactive UI Updates:** Use of Angular `async` pipe and signals for automatic UI updates when data changes, eliminating
  manual DOM manipulation.

---

## 6. Testing

### 6.1 Backend Tests (Node.js)

The backend testing strategy follows a comprehensive approach covering unit, integration, and domain testing.

#### Unit Tests

**Domain Layer Tests**
- **File:** `Backend_node/src/tests/unit/Domain/VesselVisitExecution/VesselVisitExecution.spec.ts`
- **Coverage:** 15 tests
- **Test Suites:**
    - Valid VesselVisitExecution creation with all required fields
    - Default status assignment ("InProgress")
    - VVE creation with provided UniqueEntityID
    - Support for different status values (InProgress, Completed, Cancelled)
    - Business rules validation (null/undefined checks for vvnId, vesselIMO, arrivalTime, userId)
    - Getter methods validation
- **Key Assertions:**
    - Domain entity enforces invariants at construction time
    - Factory method rejects invalid input data
    - Immutability of ID once assigned
    - Correct status defaults and transitions

**Controller Tests**
- **Files:**
    - `Backend_node/src/tests/unit/controllers/VesselVisitExecution/VveController.create.spec.ts` (13 tests)
    - `Backend_node/src/tests/unit/controllers/VesselVisitExecution/VveController.gets.spec.ts` (14 tests)
    - `Backend_node/src/tests/unit/controllers/VesselVisitExecution/VveController.update.spec.ts` (11 tests)
- **Coverage:** 38 controller tests
- **Test Categories:**
    - **Success Cases:** Valid VVE creation, proper DTO serialization, authentication handling
    - **Validation Errors:** Missing fields (vvnId, arrivalTime, userName), invalid VVN, non-approved VVN
    - **Service Failures:** VVN service unavailable (503), VVE service errors (400)
    - **Authentication:** userName extraction from currentUser.name, user.name, or body.userName
    - **Exception Handling:** Proper error propagation to Express error middleware
    - **Logging:** Creation steps, success messages, error conditions
- **Mocking Strategy:**
    - Mock services (`VveService`, `VVNService`) with Jest
    - Mock Express request/response objects
    - Mock logger for verification of log calls
    - Result monad pattern testing (isSuccess, isFailure)

**Service Tests**
- **File:** `Backend_node/src/tests/unit/services/VveService.spec.ts`
- **Coverage:** Service-level business logic validation
- **Test Focus:**
    - DTO to domain entity conversion
    - Repository interaction and ID generation
    - Status update logic
    - Query methods (by ID, by VVN, all VVEs)

#### Test Results

```bash
Test Suites: 4 passed, 4 total
Tests:       53 passed, 53 total
Time:        ~2.5s
Coverage:    High coverage on domain, controller, and service layers
```

### 6.2 Frontend Tests (Angular)

The frontend testing strategy covers unit tests for services, components, and models.

#### Service Tests

**VesselVisitExecutionService**
- **File:** `frontend/src/app/features/vessel_visit_execution/data/vessel_visit_execution.service.spec.ts`
- **Coverage:** HTTP service layer
- **Test Suites:**
    - **getAllVves:** Successful retrieval, empty list handling, error scenarios
    - **getVveById:** Found VVE, 404 error handling
    - **getVvesByVvnId:** Filter by VVN ID, empty results, error cases
    - **createVve:** Successful creation, validation errors, duplicate VVE handling (409 Conflict)
    - **completeVve:** Status update, already completed handling, not found errors
    - **Error Handling:** Network errors, 500 internal server errors, 401 unauthorized
- **HTTP Testing:**
    - Uses `HttpClientTestingModule` for isolated HTTP testing
    - Verifies request method (GET, POST, PUT)
    - Validates request URLs and payloads
    - Checks `withCredentials: true` for cookie-based auth
    - Tests error responses and status codes

#### Component Tests

**VesselVisitExecutionListComponent**
- **File:** `frontend/src/app/features/vessel_visit_execution/list/vessel_visit_execution-list.component.spec.ts`
- **Test Coverage:**
    - Component creation and initialization
    - Loading approved VVNs on ngOnInit
    - Error handling when loading fails
    - Filtering functionality (by VVE ID, vessel IMO, status)
    - Reactive UI updates with Angular signals

**VesselVisitExecutionCreateComponent**
- **File:** `frontend/src/app/features/vessel_visit_execution/create/vessel_visit_execution-create.component.spec.ts`
- **Test Coverage:** (28 tests)
    - **Form Initialization:**
        - Default values setup
        - Loading approved VVNs
        - Filtering only approved VVNs
        - Default arrival time (current date/time)
    - **Form Validation:**
        - Required field validation (vvnId, arrivalTime)
        - Form validity states
    - **VVN Selection:**
        - Auto-population of vessel information
        - selectedVvn signal updates
    - **Form Submission:**
        - Successful VVE creation
        - Error handling
        - Navigation after success
        - Submitting flag management
        - Form invalid scenarios
    - **Helper Methods:**
        - Date formatting (various DTO formats)
        - Null/undefined handling
        - Edge cases (empty VVN list, no approved VVNs)

#### Test Results

```bash
Chrome Headless: Executed 639 of 639 tests
TOTAL: 3 FAILED, 636 SUCCESS (99.5% pass rate)
Time: ~1.5s
```

**Note:** The 3 failing tests are related to WebGL/3D rendering in headless environment (LightingService), not VVE functionality.

### 6.3 End-to-End Tests (Cypress)

**VVE E2E Test Suites**
- **Files:**
    - `frontend/cypress/e2e/vve/vve.create.cy.ts` — VVE creation flow
    - `frontend/cypress/e2e/vve/vve.crud.cy.ts` — Full CRUD operations
    - `frontend/cypress/e2e/vve/vve.list.cy.ts` — List and filtering operations
    - `frontend/cypress/e2e/vve/vve.iso.cy.ts` — ISO compliance tests

**Test Scenarios:**
- **Authentication:** Login with E2E Operator credentials
- **VVN Selection:** Loading approved VVNs, selecting from dropdown
- **Form Interaction:** Filling arrival time, form validation
- **VVE Creation:** Submit form, verify success notification, check database persistence
- **Listing:** Filter by VVE ID, vessel IMO, status
- **Status Updates:** Mark VVE as completed
- **Error Handling:** Invalid inputs, network errors

**Test Data:**
- VVN ID: `2025-APRAM-000005` (approved VVN)
- Vessel IMO: `2345674`
- Test user: E2E Operator with LogisticsOperator role

### 6.4 Test Coverage Summary

| Layer | Component | Test Count | Pass Rate |
|-------|-----------|------------|-----------|
| Backend Domain | VesselVisitExecution Entity | 15 | 100% |
| Backend Controller | VveController (all methods) | 38 | 100% |
| Backend Service | VveService | Tests included | 100% |
| Frontend Service | VesselVisitExecutionService | 12+ | 100% |
| Frontend Component | List Component | 5+ | 100% |
| Frontend Component | Create Component | 28 | 100% |
| E2E | Cypress Tests | Multiple | Pass |
| **TOTAL** | **All Layers** | **~100+ tests** | **~99.5%** |

---

## 7. Observations

### **Back-end Technology Stack**

* **Architectures:**
* The primary back-end follows **Onion Architecture** principles to ensure a decoupled and testable system.
* The second back-end (**OEM module**) is implemented as an independent and modular service.

* **Frameworks & Libraries:**
* **ASP.NET Core (Web API):** Used for developing the main **RESTful APIs**.
* **Node.js & TypeScript:** Utilised for the **OEM back-end module** to ensure a scalable and type-safe environment.
* **Entity Framework Core:** The **ORM** for the main module, supporting relational providers and **InMemory** databases.
* **Mongoose:** Employed in the **OEM module** for object modelling and data persistence.
* **Domain-Driven Design (DDD):** Implementation of lightweight **DDD patterns**, including **Entities**,
  **Value Objects**, and **Repositories**.

* **Databases:**
* A relational database (e.g. SQL Server) for core business logic.
* **MongoDB:** A NoSQL database used exclusively by the **OEM module** to store operational execution data and logs.

### **Front-end Technology Stack**

* **Architecture:** A **modular and feature-based structure** designed for scalability, following Angular best practices.
* **Frameworks & Libraries:**
* **Angular:** The primary framework for the **Single Page Application (SPA)**.
* **Angular Router:** Manages navigation within the application.
* **Angular HttpClient:** Handles communication with both back-end **REST APIs**.

* **Design & UI:** **Angular Material** is used to provide a consistent and responsive interface based on **Material
  Design** guidelines.
* **Internationalisation (i18n):** **ngx-translate** provides multilingual support for **English**, **Portuguese**,
  and **Spanish**.
* **Development Setup:**
* **Node.js & npm:** For dependency management and build automation.
* **Angular CLI:** Used for project generation and development tasks.

* **Coding Standards:** **TypeScript strict mode** and **ESLint** are adopted to ensure code quality and robustness.