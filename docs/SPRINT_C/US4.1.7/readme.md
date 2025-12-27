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


The implementation of **US 4.1.7** follows the analysis and design from the previous sections and is organized according
to the project's layered architecture. The system is split into two main components: a **Backend Node API** (Express.js +
TypeScript + MongoDB) and an **Angular SPA** (frontend).

### 5.1 Backend Implementation (Node.js API)

The backend follows a domain-driven design (DDD) architecture with clear separation of concerns across multiple layers.

#### Key Layers and Components

**1. Presentation Layer (API / Controller)**

- **File:** `Backend_node/src/controllers/OperationPlanController.ts`
- **Responsibility:** Handles HTTP request/response concerns and delegates business logic to services.
- **Key Methods:**
    - `createOperationPlan(req, res, next)` — POST `/api/operationplans` — Persists an `IOperationPlanDTO` to the database.
    - `generateFromCargoManifest(req, res, next)` — POST `/api/operationplans/generate` — Generates an `IOperationPlanDTO`
      from an `ICargoManifestDTO` without persisting (preview mode).
    - `getOperationPlanById(req, res, next)` — GET `/api/operationplans/:id` — Retrieves a plan by ID.
    - `getAllOperationPlans(req, res, next)` — GET `/api/operationplans` — Lists all plans with optional filtering.
    - `getOperationPlansByDay(req, res, next)` — GET `/api/operationplans/day` — Retrieves plans for a specific date.

**2. Application Layer (Service)**

- **File:** `Backend_node/src/services/OperationPlanService.ts`
- **Responsibility:** Encapsulates business logic, orchestrates domain operations and coordinates between mappers and
  repositories.
- **Key Methods:**
    - `createOperationPlan(operationPlanDTO: IOperationPlanDTO): Promise<Result<IOperationPlanDTO>>` — Validates the DTO,
      converts it to a domain entity, persists it via repository and returns the saved DTO.
    - `generateFromCargoManifest(cargoManifestDTO: ICargoManifestDTO): Result<IOperationPlanDTO>` — Generates an operation
      plan DTO from cargo manifest data by creating operations in sequence (Preparing → Unloading → Loading) without
      persisting.
    - Business rules enforced: day must be today or in the future, at least one dock/resource/staff required, operation
      assignments must respect dock consistency.

**3. Domain Layer**

- **File:** `Backend_node/src/domain/operationPlan.ts`
- **Responsibility:** Core business entities that encapsulate business rules and invariants.
- **Key Entity:** `OperationPlan`
    - Factory method: `OperationPlan.create(props, id?)` validates invariants at construction time.
    - Immutable ID once assigned.
    - Contains operations, algorithm metadata, time windows and audit information.

**4. Mapping Layer**

- **File:** `Backend_node/src/mappers/OperationPlanMap.ts`
- **Responsibility:** Anti-corruption layer that isolates the domain from external concerns (DTOs, persistence schemas).
- **Key Methods:**
    - `toDomainFromDTO(dto: IOperationPlanDTO): OperationPlan` — Converts DTO to domain entity.
    - `toPersistence(operationPlan: OperationPlan): IOperationPlanPersistence` — Converts domain entity to MongoDB schema.
    - `toDomain(raw: IOperationPlanPersistence): OperationPlan` — Converts persistence model back to domain entity.
    - `toDTO(operationPlan: OperationPlan): IOperationPlanDTO` — Converts domain entity to DTO for API response.

**5. Persistence Layer (Repository)**

- **File:** `Backend_node/src/repos/OperationPlanRepo.ts`
- **Responsibility:** Abstracts database operations and handles ID generation strategy.
- **Key Methods:**
    - `save(operationPlan: OperationPlan): Promise<OperationPlan>` — Persists the entity to MongoDB. If the entity has no
      ID, generates a new incremental ID using the pattern `OP-YYYY-NNNNN` (e.g., `OP-2025-00001`).
    - `getNextId(): Promise<string>` — Queries the database for the current maximum sequence number for the year and
      increments it atomically.
    - ID generation uses `findOneAndUpdate` with `upsert: true` to handle concurrent writes safely.

**6. Data Transfer Objects (DTOs)**

- **File:** `Backend_node/src/dto/IOperationPlanDTO.ts`
- **DTOs Defined:**
    - `IOperationPlanDTO` — Complete operation plan structure exchanged with frontend.
    - `ICargoManifestDTO` — Input DTO for the `/generate` endpoint (contains vessel info, time windows, resource
      requirements).
    - `IDateDTO` — Date representation (day, month, year).
    - `IOperationDTO` — Individual operation within a plan.

**7. Routing and Middleware**

- **File:** `Backend_node/src/api/routes/operationPlanRoute.ts`
- **Endpoints Registered:**
    - POST `/api/operationplans` — Create and store an operation plan (secured with `isAuth` + `authorize` middleware,
      role: `LogisticsOperator`).
    - POST `/api/operationplans/generate` — Generate an operation plan DTO from cargo manifest (secured, preview mode).
    - GET `/api/operationplans/:id` — Retrieve a plan by ID (secured).
    - GET `/api/operationplans` — List all plans (secured).
    - GET `/api/operationplans/day` — Query plans by date (secured).
- **Middleware:**
    - `isAuth` — Validates JWT token from cookies/headers.
    - `authorize([Role.LogisticsOperator, Role.Admin])` — Enforces role-based access control.

**8. Dependency Injection**

- **File:** `Backend_node/src/loaders/dependencyInjector.ts` (or similar DI setup)
- Services, repositories and mappers are registered in the TypeDI container for automatic injection.

### 5.2 Frontend Implementation (Angular SPA)

The frontend is structured around a feature-based architecture with clear separation of UI, state management and HTTP
communication.

#### Key Layers and Components

**1. Routing and Guards**

- **File:** `frontend/src/app/features/operation_plans/operation_plans.routes.ts`
- **Routes Defined:**
    - `` (default) → `OperationPlansGenerateSingleCraneComponent`
    - `generate` → `OperationPlansGenerateMenuComponent` (menu to choose algorithm variant)
    - `single-crane` → `OperationPlansGenerateSingleCraneComponent`
    - `multi-crane` → `OperationPlansGenerateMultiCraneComponent`
    - `adaptive-schedule` → `OperationPlansGenerateAdaptiveComponent`
    - `automatic-schedule` → `OperationPlansGenerateAutomaticComponent`
- **Guards:** Routes are protected by `RoleGuard` (implemented elsewhere in the app) which verifies the user has the
  `LogisticsOperator` role before granting access.

**2. Presentation Layer (Components)**

- **Files:**
    - `frontend/src/app/features/operation_plans/components/generate/single-crane/operation_plans-generate-single-crane.component.ts`
    - `frontend/src/app/features/operation_plans/components/generate/multi-crane/operation_plans-generate-multi-crane.component.ts`
    - `frontend/src/app/features/operation_plans/components/generate/adaptive/operation_plans-generate-adaptive.component.ts`
    - `frontend/src/app/features/operation_plans/components/generate/automatic/operation_plans-generate-automatic.component.ts`
    - `frontend/src/app/features/operation_plans/components/generate/generate-menu/operation_plans-generate-menu.component.ts`
- **Responsibility:** Thin presentation controllers that delegate business logic to the ViewModel. Handle user
  interactions (button clicks, form submissions) and bind to ViewModel observables for reactive UI updates.

**3. State Management Layer (ViewModel)**

- **File:** `frontend/src/app/features/operation_plans/components/generate/operation_plans-generate.view-model.ts`
- **Responsibility:** Shared ViewModel that encapsulates state management and orchestration logic for all generation
  variants. Uses RxJS `BehaviorSubject` observables to hold UI state.
- **Key Observables:**
    - `selectedDate$` — The target date for plan generation.
    - `scheduleTable$` — The schedule preview table (result from DockingSchedule API).
    - `schedules$` — Input configuration for each vessel (arrival/departure times, load/unload hours).
    - `inProgress$` — Loading state indicator.
    - `vvnList$` — List of Vessel Visit Notifications for the selected date.
- **Key Methods:**
    - `generate(date, algorithm)` — Calls DockingSchedule API to generate a quick preview (Phase 1).
    - `generateAndSaveAndNotifyAll(author, algorithm)` — Orchestrates Phase 2: for each vessel, calls
      `generateFromCargoManifest` to produce an `IOperationPlanDTO`, then calls `createOperationPlan` to persist it.
      Displays per-vessel notifications and a final summary.
    - `buildPayloadForRow(row, author, algorithm)` — Prepares a row for generation by delegating to the Mapper.

**4. Mapping Layer**

- **File:** `frontend/src/app/features/operation_plans/mappers/operation-plan-persistence.mapper.ts`
- **Key Function:**
    - `mapScheduleRowToCargoManifestDTO(row: ScheduleRowModel, author: string, selectedDateISO?: string, algorithm = 
    'Heuristic'): ICargoManifestDTO` — Converts a UI schedule row to the `ICargoManifestDTO` required by the backend
      `/generate` endpoint.

**5. HTTP Communication Layer (Service)**

- **File:** `frontend/src/app/features/operation_plans/services/operation_plans.service.ts`
- **Responsibility:** Abstracts HTTP calls to backend APIs.
- **Key Methods:**
    - `run(schedules, dockId?, staffIds?, craneIds?)` — POST `/api/DockingSchedule/run` — Calls the DockingSchedule API
      (external scheduling service) for quick preview generation.
    - `runBruteforce(...)` — POST `/api/DockingSchedule/run/bruteforce`
    - `runMultiCraneGreedy(...)` — POST `/api/DockingSchedule/run/multicrane/greedy`
    - `runMultiCraneGenetic(...)` — POST `/api/DockingSchedule/run/multicrane/genetic`
    - `runMultiCraneAuto(...)` — POST `/api/DockingSchedule/run/multicrane/auto`
    - `generateFromCargoManifest(cargoManifestDTO)` — POST `/api/operationplans/generate` — Calls the OEM backend to
      generate an `IOperationPlanDTO` from cargo manifest data (preview, not persisted).
    - `createOperationPlan(operationPlan)` — POST `/api/operationplans` — Persists an operation plan to the OEM database.

**6. Data Transfer Objects (DTOs)**

- **File:** `frontend/src/app/features/operation_plans/dto/operation-plan.dto.ts`
- **DTOs Defined:**
    - `IOperationPlanDTO` — Complete operation plan structure matching the backend contract.
    - `ICargoManifestDTO` — Input DTO for generation.
    - `IDateDTO`, `IOperationDTO`, etc.

**7. UI Feedback Services**

- **NotificationService** — Displays toast notifications (success/error/info messages) to the user.
- **TranslationService** — Provides internationalization (i18n) support for multi-language deployments. All user-facing
  messages are translated using translation keys.

### 5.3 End-to-End Flow (Implementation Summary)

**Phase 1: Quick Schedule Preview**

1. User selects date and algorithm in the Angular SPA.
2. Component calls `ViewModel.generate(date, algorithm)`.
3. ViewModel calls `OperationPlansService.run(schedules, ...)` (or variant).
4. Service sends `POST /api/DockingSchedule/run` to the DockingSchedule API (external scheduling service).
5. DockingSchedule returns schedule preview (table rows with assigned resources and time windows).
6. ViewModel updates `scheduleTable$` observable, triggering UI update.
7. User reviews the preview table (not persisted).

**Phase 2: Generate and Persist (per vessel)**

1. User clicks "Save Operation Plans".
2. Component calls `ViewModel.generateAndSaveAndNotifyAll(author, algorithm)`.
3. ViewModel iterates over `scheduleTable$` rows (one row per vessel).
4. For each row:
    - ViewModel calls `mapScheduleRowToCargoManifestDTO()` to create `ICargoManifestDTO`.
    - ViewModel calls `OperationPlansService.generateFromCargoManifest(cargoManifestDTO)`.
    - Service sends `POST /api/operationplans/generate` to the OEM backend.
    - Backend `OperationPlanController.generateFromCargoManifest()` receives request.
    - Controller delegates to `OperationPlanService.generateFromCargoManifest()`.
    - Service creates operations (Preparing → Unloading → Loading) and returns `IOperationPlanDTO` (200 OK, not
      persisted).
    - Frontend receives generated DTO.
    - ViewModel calls `OperationPlansService.createOperationPlan(operationPlan)`.
    - Service sends `POST /api/operationplans` to the OEM backend.
    - Backend `OperationPlanController.createOperationPlan()` receives request.
    - Middleware validates JWT token and role (`LogisticsOperator`).
    - Controller delegates to `OperationPlanService.createOperationPlan(operationPlanDTO)`.
    - Service calls `OperationPlanMap.toDomainFromDTO()` → `OperationPlan.create()` (domain entity).
    - Service calls `OperationPlanRepo.save(operationPlan)`.
    - Repository generates ID via `getNextId()` (pattern: `OP-YYYY-NNNNN`).
    - Repository calls `OperationPlanMap.toPersistence()` and persists to MongoDB via `findOneAndUpdate(upsert: true)`.
    - Repository calls `OperationPlanMap.toDomain()` to reconstruct entity with assigned ID.
    - Service calls `OperationPlanMap.toDTO()` and returns `Result.ok(IOperationPlanDTO)`.
    - Controller returns `201 Created` with persisted DTO.
    - Frontend receives success confirmation.
    - ViewModel calls `NotificationService` to display per-vessel success message.
5. After all vessels processed, ViewModel displays final summary notification.

### 5.4 Key Implementation Patterns and Techniques

**Backend:**
- **Domain-Driven Design (DDD):** Clear separation between domain entities, application services, and infrastructure
  concerns (repositories, mappers).
- **Result Monad:** Service methods return `Result<T>` instead of throwing exceptions, allowing explicit error handling
  in the happy path.
- **Mapper Pattern:** `OperationPlanMap` acts as an anti-corruption layer, isolating domain logic from DTO and
  persistence schemas.
- **Repository Pattern:** `OperationPlanRepo` abstracts MongoDB operations, allowing domain to remain
  persistence-agnostic.
- **Incremental ID Generation:** Custom strategy (`OP-YYYY-NNNNN`) implemented in repository with atomic operations to
  prevent collisions.
- **Middleware Pipeline:** `isAuth` + `authorize` ensure all endpoints are secured and enforce role-based access control.

**Frontend:**
- **Reactive State Management:** RxJS `BehaviorSubject` observables + Angular `async` pipe for reactive UI updates
  without manual DOM manipulation.
- **Separation of Concerns:** Components (presentation) → ViewModel (orchestration) → Service (HTTP) → Backend API.
- **Mapper Functions:** Pure transformation functions that convert UI models to backend DTOs.
- **Lazy Loading:** Routes use Angular's `loadComponent` for code splitting and performance optimization.
- **Error Handling:** `catchError` operators in RxJS streams to handle per-vessel failures gracefully and display
  user-friendly notifications.
- **Internationalization (i18n):** All user-facing messages use `TranslationService` for multi-language support.

---

## 6. Observations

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