# US 4.1.8

## 1. Context

As a **Logistics Operator**, I need to update an in-progress **Vessel Visit Execution (VVE)** with the actual berth time 
and the dock effectively used. This functionality is critical for operational monitoring, as it allows the system to 
capture real-time deviations from the original planning (VVN).

When a vessel arrives, it may be assigned to a different dock than originally planned due to unforeseen quay congestion 
or maintenance. Recording the **actual berth time** and the **actual dock ID** ensures that the system provides an 
accurate representation of the port's status. Furthermore, the automatic generation of warnings in case of discrepancies 
provides immediate visibility into planning misalignments, which is essential for post-operational analysis and 
performance reporting.

This User Story belongs to **Sprint C** and is integrated into the **Operations & Execution Management (OEM)** module. 
It acts as a bridge between the approved Vessel Visit Notification (VVN) and the live execution phase.

### 1.1 List of issues

Analysis: ✅ Done

Design: ✅ Done

Implement: ✅ Done

Test: ✅ Done

---

## 2. Requirements

**As** a Logistics Operator,

**I want** to update an in-progress VVE with the actual berth time and dock used,

**So that** discrepancies from the planned dock assignment are recorded.

### Acceptance Criteria

* ***AC01*** – **API Update Support:** The REST API must support the update of the actual berth time and the dock ID for 
an active Vessel Visit Execution.
* ***AC02*** – **Discrepancy Detection:** If the assigned (actual) dock differs from the planned dock defined in the 
VVN, the system must automatically add a warning or a formal note to the execution record.
* ***AC03*** – **Auditability:** All updates must be timestamped and logged, recording the author and the change details 
to ensure full traceability.
* ***AC04*** – **State Management:** This operation is only applicable to executions currently marked as "In Progress" 
or equivalent active states.

### Dependencies

* US 4.1.7 – Start Vessel Visit Execution: (Direct Dependency) This US initializes the VVE. US 4.1.8 updates the record 
once the vessel is effectively at the berth.

---

## 3. Analysis

This User Story focuses on the transition from the planning stage to the physical arrival of the vessel at the port. 
The analysis centers on the **VesselVisitExecution** aggregate, which acts as the "living record" of a vessel's stay. 
By updating the actual berth time and the dock used, the system ensures that the digital twin of the port matches the 
physical reality on the quayside.

The `VesselVisitExecution` aggregate is responsible for maintaining the state of the visit and calculating any deviations 
from the original **VesselVisitNotification (VVN)**.

Primary elements of the **VesselVisitExecution** aggregate for this US:

* **VesselVisitExecutionID**: A value object providing the unique identifier for the execution record.
* **ActualArrival**: A value object that captures the **Actual Berth Time**. This is the official timestamp of when the 
vessel was successfully moored.
* **ExecutionStatus**: A value object representing the current phase of the visit. For this User Story, the execution 
must be in a state that allows updates (e.g., *In Progress* or *Arrived*).
* **VesselVisitExecutionLog**: A collection of value objects used for auditability. This is where the system will 
automatically record the **warning or note** if a dock discrepancy is detected.
* **Dock (docked at)**: A reference to the physical `Dock` entity. This represents the **Actual Dock** where the vessel 
is currently located.

Relevant relationships and logic:

* **Comparison with Notification**: The `VesselVisitExecution` maintains a mandatory link to the `VesselVisitNotification`. 
To fulfill **AC02**, the system retrieves the `plannedDock` from the notification and compares it with the `ActualDock` 
provided by the operator.
* **Author Tracking**: The execution is linked to the `LogisticOperator` who performs the update, ensuring that the 
audit log satisfies the traceability requirements.
* **Data Consistency**: The aggregate ensures that the `ActualArrival` time is logical (e.g., it cannot be in the future 
or prior to the vessel's departure from the previous port).

The diagram below visually represents these relationships and should be used as the technical reference for implementation, 
specifically highlighting how the execution aggregate coordinates data from the original notification and the physical 
dock resources:

![Domain Model Vessel Visit Execution Aggregate](../../global_artifacts/analysis/images/1.11_vessel_visit_execution.svg)

---

## 4. Design

### Level 1 – Process View

This functionality allows the **Logistics Operator** to record the transition of a vessel from its approach phase to its 
effective arrival at the berth. The process focuses on capturing real-time operational data—specifically the **actual 
berth time** and the **actual dock ID**—ensuring the system accurately reflects the physical state of the port.

The workflow begins when the operator selects an active (in-progress) Vessel Visit Execution. The system displays a form 
containing the planned details and allows the entry of the actual berthing information. Upon submission, the system 
performs an automated cross-check: it compares the actual dock used with the planned dock specified in the original 
Vessel Visit Notification (VVN). If a discrepancy is identified, the system automatically appends a warning note to the 
record. The operation concludes with a confirmation message and the persistent logging of the transaction for auditability.

![Level 1 US 4.1.8](images/level1_process_view_us4.1.8.svg)

### Level 2 – Process View

This detailed process view breaks down the interaction between the **Logistics Operator**, the system's **Visualization 
(UI)** component, and the **Information Management (OEM)** backend module. The OEM module serves as the core orchestrator 
for managing the state of **Vessel Visit Executions (VVE)** and enforcing operational business rules.

The workflow is structured around the transition from a vessel's approach to its actual mooring. The process is divided 
into two phases: **Retrieval**, where the system provides the operator with the current execution context and valid 
resources, and **Execution Update**, where the backend performs the critical logic of comparing the physical reality 
(Actual Dock) with the original plan (Planned Dock). This separation ensures that the **discrepancy detection** and 
automated audit logging are handled by the backend, maintaining the "Ground Truth" regardless of the interface used.

![Level 2 US 4.1.8](images/level2_process_view_us4.1.8.svg)

### Level 3 – Process View Frontend

This process view details the interaction between the **Logistics Operator** and the **Single Page Application (SPA)** 
to update the berthing information of an active vessel visit. The workflow is designed to provide the operator with the 
necessary context from the original plan while facilitating the recording of actual operational data in the **Operations 
& Execution Management (OEM)** module.

#### Phase 1: VVE Context Retrieval

* **Selection**: The operator selects a **Vessel Visit Execution (VVE)** currently marked as "In Progress".
* **Data Fetching**: The **Component** triggers the `loadExecutionData` method in the **ViewModel**, which calls the 
**VesselExecutionService**.
* **Context Loading**: The service fetches the specific VVE details and the list of available docks from the backend. 
The **ViewModel** prepares the UI state, displaying the **Planned Dock** as a reference point for the operator.

#### Phase 2: Berthing Update and Discrepancy Notification

* **Submission**: The operator enters the **Actual Berth Time** and selects the **Actual Dock** used.
* **Data Mapping**: The **ViewModel** uses the **Mapper** to structure the data into a `IVesselBerthUpdateDTO`.
* **Persistence**: The **Service** sends a `PATCH` request to the OEM API.
* **Feedback**: The backend returns the updated execution record along with any discrepancy notes (if the dock changed). 
The **ViewModel** updates the status, and the **View** displays a success notification or a warning if a dock discrepancy 
was detected.

> **Note:** The concluding arrows refer to the `level3_process_view_us4.1.8_backend` diagram.

![Level 3 US 4.1.8 Frontend](images/level3_process_view_us4.1.8_frontend.svg)

### Level 3 – Process View Backend

This level provides a precise, implementation-oriented view of how the **Operations & Execution Management (OEM)** 
backend handles the update of berthing data for an active vessel visit. The backend implements the logic to record the 
ground truth while automatically detecting deviations from the original plan.

The backend exposes a specific endpoint to handle this transition:

* `PATCH /api/vesselvisitexecutions/{id}/berth-data` — Accepts an `IVesselBerthUpdateDTO` (containing `actualBerthTime` 
and `actualDockId`), performs the discrepancy check, and updates the execution record.

**Detailed flow (Logic and Orchestration):**

1. **Request Handling**: The **Backend API** routes the request to `VesselVisitExecutionController.updateBerthData`. 
The request is secured via `isAuth` and `authorize` middlewares (Role: `LogisticsOperator`).
2. **Service Delegation**: The **Controller** invokes `VesselVisitExecutionService.updateBerthData(id, DTO)`.
3. **Domain Loading**: The **Service** uses the **Repository** to load the `VesselVisitExecution` aggregate. This 
aggregate includes the reference to its original `VesselVisitNotification` (VVN).
4. **Discrepancy Detection & Update**:
   * The Service (or the Aggregate internally) compares the provided `actualDockId` with the `plannedDockId` stored in 
   the associated VVN.
   * If they differ, a **Warning Note** is automatically generated and added to the execution's log/metadata.
   * The `actualArrival` and `dock` reference are updated within the domain entity.
5. **Persistence**: The **Service** calls `VesselVisitExecutionRepo.save(vve)`. This operation is timestamped and logged 
for audit purposes within the persistence layer.
6. **Response**: The updated entity is mapped back to an `IVesselVisitExecutionDTO` and returned with a `200 OK` status, 
including the newly generated discrepancy notes.

![Level 3 US 4.1.8 Backend](images/level3_process_view_us4.1.8_backend.svg)

### Level 4 – Process View Frontend

This level provides a detailed implementation view of the **Vessel Visit Execution (VVE)** update process. Unlike a 
standalone creation form, this functionality is integrated directly into the **Execution Dashboard**. The **Logistics 
Operator** triggers the update from an existing list of active visits, allowing for a seamless transition from monitoring 
to data entry.

**Key Implementation Details:**

* **Contextual UI:** The update is triggered by a specific row in the VVE table. The **Component** passes the existing 
VVE object to the **ViewModel**, eliminating the need for a separate fetch call for the execution's base data.
* **Reference Data:** The **ViewModel** fetches the latest list of **Docks** to ensure the operator can only select valid, 
existing physical resources.
* **Comparison Logic Visibility:** While the backend performs the discrepancy check, the UI displays the **Planned 
Dock** (from the VVN) as a read-only field next to the **Actual Dock** input to assist the operator.
* **Reactive State Updates:** Upon a successful `PATCH` request, the **ViewModel** updates only the specific record 
within the local `BehaviorSubject`. This ensures the table row reflects the new berth time and dock immediately without 
a full page refresh.
* **Automated Feedback:** If the backend response includes a `discrepancyNote` (triggered by a dock mismatch), the 
**NotificationService** automatically presents a warning to the operator.

![Level 4 US 4.1.8 Frontend](images/level4_process_view_us4.1.8_frontend.svg)

### Level 4 – Process View Backend

This level provides a detailed, implementation-oriented view of the backend logic for updating a **Vessel Visit Execution
(VVE)** with actual berthing data. The flow emphasises the **Domain-Driven Design (DDD)** approach, where the business 
logic—specifically the detection of dock discrepancies—is encapsulated within the **Domain Aggregate**.

The backend ensures that the "Actual vs Planned" comparison is performed server-side to maintain the integrity of the 
audit log. The repository handles the atomic update to **MongoDB**, ensuring that the timestamped notes regarding any 
discrepancies are permanently attached to the execution record.

**Key Backend Logic:**

* **State Validation**: The service ensures the VVE exists and is in a state that permits berthing updates (e.g., *In 
Progress*).
* **Discrepancy Note Generation**: The `VesselVisitExecution` aggregate performs a comparison between the `ActualDockID` 
provided in the request and the `PlannedDockID` stored in the linked **Vessel Visit Notification (VVN)**.
* **Audit Logging**: The system automatically generates a log entry within the `executionLogs` collection of the aggregate, 
capturing the change, the author, and the server-side timestamp.

![Level 4 US 4.1.8 Backend](images/level4_process_view_us4.1.8_backend.svg)

---

## 5. Implementation

This section describes the actual implementation delivered for US 4.1.8. It covers the end-to-end flow (frontend → 
backend → persistence), the main design choices, relevant files, and how to run and validate the change locally.

### 5.1 Overview

- Purpose: allow a Logistics Operator to update an in-progress Vessel Visit Execution (VVE) with the actual berth time 
and the actual dock used, detect discrepancies versus the planned dock (VVN), and persist an auditable log entry with 
author and timestamp.
- Scope: the feature spans the OEM backend (Node.js + TypeScript + Mongoose) and the Angular frontend. The backend is 
the source of truth for discrepancy detection and persistence; the frontend performs UI-side convenience (auto-generate 
notes, normalize payload) before calling the API.

### 5.2 API contract

- Endpoint: PATCH /oem-api/vessel-visit-executions/{vveId}/berth-info
- Payload (UpdateBerthInfoDTO):
  - dockId: string (e.g. "D00001")
  - actualArrive: ISO datetime string (e.g. "2025-12-27T15:00:00Z")
  - userId: string (authenticated user name or id)
  - notes: optional string — included only when a dock change happens and a meaningful note exists; otherwise omitted.
- Success: 200 OK with updated VVE DTO
- Errors: 4xx for validation (missing fields, invalid state), 5xx for server errors

Files (frontend/back-end) referencing the contract:
- Frontend: `frontend/src/app/features/vessel_visit_execution/services/vessel_visit_execution.service.ts`
- Backend: `Backend_node/src/api/routes/...` and `Backend_node/src/controllers/VveController.ts`
- DTO definitions: `Backend_node/src/dto/IVveDTO.ts` and `Backend_node/src/dataschema/IVvePersistence.ts`.

### 5.3 Backend implementation (high level)

1. Controller & routing
   - `VveController` exposes the PATCH endpoint and forwards validation to the service layer. Route registered under OEM 
   API prefix (`/oem-api/...`).
   - Middlewares apply authentication/authorization (LogisticsOperator role).

2. Service layer
   - Responsible for business orchestration:
     - Loads the `VesselVisitExecution` aggregate from the repository by `vveId`.
     - Validates VVE state (only `InProgress` allowed for updates).
     - Compares incoming `dockId` with the `plannedDock` retrieved from the associated `VesselVisitNotification` (VVN) 
     when necessary.
     - If a discrepancy is detected (actual ≠ planned) the service creates a note describing the change and appends an 
     audit `log` entry (timestamp + userId + notes).
     - Updates `arrivalTime` and `dockId` on the aggregate and saves via repository.
   - Key location: `Backend_node/src/services/*` and `Backend_node/src/controllers/VveController.ts`.

3. Domain objects and value objects
   - `VesselVisitExecution` aggregate: encapsulates execution state, dock assignment, arrival time, and log history.
   - `VesselVisitExecutionLog` value object: immutable representation of a log entry (timestamp, notes, userId). 
   Validation ensures timestamp validity and notes constraints.
   - Value objects and creation flows are in `Backend_node/src/domain/VesselVisitExecution/ValueObjects`.

4. Persistence and mapping
   - Mongoose schema: `Backend_node/src/persistence/schemas/vesselVisitExecutionSchema.ts`. Stores `domainId`, `vvnId`, 
   `vesselIMO`, `arrivalTime`, `userId`, `status`, optional `dockId`, `log` (array of subdocuments), and `operations`.
   - Mapper: `Backend_node/src/mappers/VveMap.ts` converts between persistence documents and domain aggregates / DTOs. 
   The mapper normalizes `notes` (omits empty/whitespace) and converts timestamps reliably.
   - Repository: `Backend_node/src/persistence/repos/*` implements loading/saving aggregates using the schema and the 
   mapper.

5. Validation and edge cases
   - The backend enforces that updates are only allowed in valid states (e.g., `InProgress`).
   - Notes: the backend accepts `notes` omitted; the mapper will not persist empty/whitespace notes. The VO validates 
   timestamps and user identity.

### 5.4 Frontend implementation (high level)

1. Component & ViewModel
   - Component: `frontend/src/app/features/vessel_visit_execution/components/update-berth/vessel_visit_execution-update-berth.component.ts` with template `...html` and `...css`.
   - ViewModel: `.../update-berth.view-model.ts` encapsulates reactive UI state, loads a VVE, loads docks, prepares the 
   payload and calls the service.
   - The component registers the ViewModel as a provider so unit tests can instantiate it via DI.

2. Client-side rules (important)
   - The UI pre-populates the dock selection with the current assigned dock (VVE.dockId) if present or with a fallback 
   dock from the VVN when VVE lacks one.
   - Notes are only sent when the selected `dockId` differs from the currently assigned dock (VVE.dockId or fallback 
   from VVN). In that case, the UI may auto-generate a note explaining the change: e.g. "Dock changed from D00002 to 
   D00003 at 2025-12-27T16:00:00Z by operator-1".
   - If the note is empty or whitespace it is omitted from the payload (the frontend strips empty/whitespace `notes`).

3. Mapper & service
   - Mapper `frontend/.../vessel_visit_execution.mapper.ts` converts the UI model to `UpdateBerthInfoDTO` and formats 
   `actualArrive` as an ISO string.
   - HTTP call: `VesselVisitExecutionService.updateBerthInfo(vveId, payload)` performs `PATCH /oem-api/vessel-visit-executions/{vveId}/berth-info`.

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
