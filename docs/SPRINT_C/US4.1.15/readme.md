# US 4.1.15

## 1. Context

As a **Logistics Operator**, I need to record and manage **Complementary Tasks** performed during vessel visits. 
Complementary Tasks represent non-cargo activities such as inspections, cleaning, maintenance, and safety procedures 
that are essential for vessel compliance and port operations efficiency.

Unlike primary cargo operations, complementary tasks may either:
- **Run in parallel** with ongoing cargo operations (e.g., inspections that don't interfere with loading/unloading), or
- **Temporarily suspend** execution of ongoing cargo operations until completion (e.g., maintenance, safety procedures).

By tracking these tasks, the system can better account for operational efficiency and time spent on mandatory 
auxiliary activities during vessel visits.

This user story belongs to **Sprint C** and is a core component of the **Operations & Execution Management (OEM)** 
module, building upon US 4.1.14 (Complementary Task Categories).

### 1.1 List of issues

Analysis: ✅ Done

Design: ✅ Done

Implement: ✅ Done

Test: ✅ Done

---

## 2. Requirements

**As** a Logistics Operator,

**I want** to record and manage Complementary Tasks performed during vessel visits,

**So that** non-cargo activities (e.g., inspections, cleaning, maintenance) can be tracked and correlated with 
operational efficiency.

### Acceptance Criteria

* ***AC01*** – A Complementary Task may either run in parallel with ongoing cargo operations (e.g., inspection), or 
temporarily suspend execution of ongoing cargo operations until it is concluded (e.g., maintenance, safety procedure).
* ***AC02*** – CRUD operations for Complementary Tasks must be provided via the REST API.
* ***AC03*** – The SPA must provide a simple form to log or edit Complementary Tasks.
* ***AC04*** – The SPA must provide filtering and listing Complementary Tasks by vessel (VVE), date range, or status.
* ***AC05*** – The SPA must highlight ongoing tasks that are currently impacting operations (blocking tasks).
* ***AC06*** – Each task record must include:
  * A unique generated ID (`taskRecordId`)
  * A reference to its Category (`taskCategoryId`)
  * The responsible team or service (`assignedStaff`)
  * The start and end timestamps (time window: `startTime`, `endTime`)
  * The completion status (`status`: InProgress, Completed, Cancelled)
  * The VVE on which the task is being performed (`vveId`)
  * The execution mode (`executionMode`: Parallel or Blocking)

## 3. Analysis

This User Story focuses on the **ComplementaryTaskRecord** aggregate within the OEM module. The goal is to provide a 
comprehensive system for logging, tracking, and managing non-cargo activities during vessel visits.

The `ComplementaryTaskRecord` aggregate captures the execution details of auxiliary port activities. It links to both 
a task category (defined in US 4.1.14) and a specific Vessel Visit Execution (VVE), enabling correlation between 
tasks and their impact on operational timelines.

Primary elements of the **ComplementaryTaskRecord** aggregate:

* **TaskRecordID**: A unique auto-generated identifier for each task record.
* **TaskCategoryId**: Reference to the ComplementaryTaskCategory (from US 4.1.14) classifying the task type.
* **VveId**: Reference to the Vessel Visit Execution during which the task is performed.
* **CreatedBy**: The Logistics Operator who logged the task.
* **AssignedStaff**: Array of staff IDs responsible for executing the task.
* **StartTime**: The timestamp when the task begins (required).
* **EndTime**: The timestamp when the task is expected to or did end (required).
* **Status**: Current status of the task (InProgress, Completed, Cancelled).
* **ExecutionMode**: Indicates whether the task runs in Parallel or Blocking mode.
* **Notes**: Optional free-text field for additional context.
* **BlocksCargoOperations**: Computed boolean indicating if the task is currently impacting operations.

### Domain Model

```
┌─────────────────────────────────────────────────────────────────┐
│                    ComplementaryTaskRecord                       │
├─────────────────────────────────────────────────────────────────┤
│  - taskRecordId: TaskRecordID (unique, auto-generated)          │
│  - taskCategoryId: string (FK → ComplementaryTaskCategory)      │
│  - vveId: string (FK → VesselVisitExecution)                    │
│  - createdBy: string (user ID)                                  │
│  - assignedStaff: string[]                                      │
│  - startTime: TaskStartTime                                     │
│  - endTime: TaskEndTime                                         │
│  - status: TaskStatus (InProgress | Completed | Cancelled)      │
│  - executionMode: TaskExecutionMode (Parallel | Blocking)       │
│  - notes: string (optional)                                     │
│  - createdAt: Date                                              │
│  - updatedAt: Date                                              │
├─────────────────────────────────────────────────────────────────┤
│  + start(): Result<void>                                        │
│  + complete(endTime): Result<void>                              │
│  + cancel(): Result<void>                                       │
│  + updateAssignedStaff(staffIds): Result<void>                  │
│  + updateStartTime(time): Result<void>                          │
│  + updateEndTime(time): Result<void>                            │
│  + updateNotes(notes): Result<void>                             │
│  + blocksCargoOperations(): boolean                             │
└─────────────────────────────────────────────────────────────────┘
```

### Value Objects

* **TaskRecordID**: Unique identifier, auto-generated UUID.
* **TaskStartTime**: Validated datetime ensuring the task start is valid.
* **TaskEndTime**: Validated datetime, must be after start time.
* **TaskStatus**: Enumeration with valid transitions (InProgress → Completed/Cancelled).
* **TaskExecutionMode**: Enumeration (Parallel, Blocking).

---

## 4. Design

### Level 1 – Process View

This functionality allows the **Logistics Operator** to manage complementary task records during vessel visits. 
The process ensures that non-cargo activities are logged with their execution details, enabling tracking of 
operational efficiency and identification of tasks impacting cargo operations.

The workflow begins when the operator accesses the task management section. The system displays a list of existing 
tasks with filtering options. The operator can create new tasks, edit existing ones, or update task status. 
Tasks with blocking execution mode that are currently in progress are highlighted to alert operators.

![Level 1 US 4.1.15](images/level1_process_view_us4.1.15.svg)

### Level 2 – Process View

This view illustrates the interaction between the **Logistics Operator**, the **Visualization (UI)**, and the 
**Information Management (OEM)** backend. The OEM module operates as a decentralized service responsible for the 
persistence and business logic of the task records.

The process covers three main phases:
1. **Retrieval**: Loading existing tasks with optional filters (VVE, status, date range).
2. **Creation/Update**: Submitting new task data or modifications to existing tasks.
3. **Status Management**: Updating task status (marking as completed or cancelled).

![Level 2 US 4.1.15](images/level2_process_view_us4.1.15.svg)

### Level 3 – Process View Frontend

This process view details the interaction between the **Logistics Operator** and the **Single Page Application 
(SPA)** to manage **Complementary Task Records**. The workflow ensures a clear separation between the UI 
presentation, state management, and the OEM backend module.

#### Phase 1: Task List Retrieval and Filtering

* **Initialization**: When the operator accesses the task management section, the **View** triggers initialization.
* **Data Request**: The **Component** delegates to the **ViewModel**, which calls the `getAllTasks()` method in 
  the **ComplementaryTaskService**.
* **Service Communication**: The service executes a `GET` request to the `/api/complementary-tasks` endpoint with 
  optional query parameters for filtering.
* **UI Update**: The returned list is stored in the **ViewModel's** state. The **View** renders the list with 
  visual highlighting for blocking tasks currently in progress.

#### Phase 2: Task Creation

* **Form Display**: The operator navigates to the create form and enters task details (category, VVE, staff, 
  time window, execution mode).
* **DTO Transformation**: The **ViewModel** uses a **Mapper** to convert form input into an 
  `ICreateComplementaryTaskRecordDTO`.
* **API Interaction**: The **Service** sends a `POST` request to create the task.
* **Feedback**: Upon success (`201 Created`), the **NotificationService** displays a success message and the 
  operator is redirected to the task list.

#### Phase 3: Task Update

* **Edit Navigation**: The operator selects a task to edit, triggering navigation to the edit form.
* **Data Loading**: The **ViewModel** loads the existing task data by ID.
* **Modification**: The operator modifies allowed fields (assigned staff, time window, notes).
* **Persistence**: The **Service** sends a `PUT` request with the updated data.

> **Note:** The concluding arrows refer to the `level3_process_view_us4.1.15_backend` diagram.

![Level 3 Frontend](images/level3_process_view_us4.1.15_frontend.svg)

### Level 3 – Process View Backend

The backend implementation for **US 4.1.15** provides the RESTful infrastructure to manage complementary task 
records. It ensures all tasks are validated, properly linked to their categories and VVEs, and stored with 
accurate timestamps.

* **Retrieval**: The `ComplementaryTaskRecordController` handles `GET` requests with various filtering options:
  - `GET /api/complementary-tasks` - All tasks (with optional query filters)
  - `GET /api/complementary-tasks/:id` - Specific task by ID
  - `GET /api/complementary-tasks/vve/:vveId` - Tasks by VVE
  - `GET /api/complementary-tasks/category/:categoryId` - Tasks by category
  - `GET /api/complementary-tasks/blocking/active` - Active blocking tasks

* **Creation**: For `POST` requests, the `ComplementaryTaskRecordService` validates all required fields, 
  creates value objects for timestamps and status, and delegates to the **Repository** for persistence.

* **Update**: `PUT` requests allow modification of assigned staff, time window, and notes. The domain entity 
  enforces business rules such as ensuring end time is after start time.

* **Status Management**: `PATCH` requests to `/api/complementary-tasks/:id/status` handle status transitions 
  with proper validation of allowed transitions.

* **Deletion**: `DELETE` requests remove task records when necessary.

![Level 3 Backend](images/level3_process_view_us4.1.15_backend.svg)

### Level 4 – Process View Frontend

This level provides a detailed, implementation-oriented view of the frontend flow for managing **Complementary 
Task Records**. It illustrates how the Angular SPA orchestrates the lifecycle from route authorization, 
data retrieval, form handling, to task persistence.

The frontend architecture for this user story is designed for operational efficiency and data accuracy:

* **Authorization & Routing**: The `RoleGuard` ensures that only users with the **Logistics Operator** role can 
  access the task management interface.
* **Reactive State Management**: The `ComplementaryTasksListViewModel` uses Angular signals to maintain real-time 
  task lists with filtering capabilities.
* **Filter Management**: Filters for status, VVE, and date range are managed as reactive signals that automatically 
  update the displayed task list.
* **Visual Highlighting**: Blocking tasks with `InProgress` status are visually highlighted to alert operators.
* **Data Transformation**: Mappers convert form states into standardized DTOs for API communication.
* **User Feedback**: The `NotificationService` provides context-aware feedback for all operations.

#### Detailed Flow

1. **Initialization**: When the operator navigates to the task list route, the system validates their credentials. 
   Upon success, the **ViewModel** triggers a fetch of all tasks and available categories.
2. **Filtering**: The operator can filter tasks by status, VVE ID, start date, end date, or toggle to show only 
   blocking tasks.
3. **Task Management**: The operator can create new tasks, edit existing ones, cancel in-progress tasks, or 
   delete task records.
4. **Real-time Updates**: After any modification, the task list is refreshed to reflect current state.

![Level 4 Frontend](images/level4_process_view_us4.1.15_frontend.svg)

### Level 4 – Process View Backend

This level provides a detailed, implementation-oriented view of the backend persistence flow for **Complementary 
Task Records**. It demonstrates how data flows through the OEM backend layers—from the API entry point through 
security middleware, controller, service, mapper, domain entities, and repository.

The backend implementation follows a strictly decoupled layered architecture:

* **Backend API**: The entry point that handles HTTP routing for task operations.
* **Middleware (isAuth / authorize)**: Security layer that validates the user's session and verifies the 
  **Logistics Operator** role before allowing task management operations.
* **Controller**: The `ComplementaryTaskRecordController` coordinates the HTTP request/response cycle for all 
  task-related endpoints.
* **Service**: The `ComplementaryTaskRecordService` orchestrates the domain logic, validating inputs, creating 
  value objects, and coordinating with the repository.
* **Mapper**: The `ComplementaryTaskRecordMap` serves as an anti-corruption layer, isolating the domain from 
  persistence schemas and external DTOs.
* **Domain Entity**: The `ComplementaryTaskRecord` aggregate root enforces business rules such as valid status 
  transitions and time window validation.
* **Repository**: The `ComplementaryTaskRecordRepo` handles persistence in **MongoDB**, performing CRUD operations 
  and filtering queries.

#### Detailed Flow for Task Creation

1. **Request & Authorization**: The backend receives a `POST /api/complementary-tasks` request. The middleware 
   verifies the operator's identity and permissions.
2. **Validation**: The service validates all required fields (category ID, VVE ID, staff, time window, 
   execution mode).
3. **Value Object Creation**: Value objects are created for `TaskStartTime`, `TaskEndTime`, `TaskStatus`, and 
   `TaskExecutionMode` with appropriate validation.
4. **Domain Entity Creation**: The `ComplementaryTaskRecord.create()` factory method constructs the aggregate 
   with initial `InProgress` status.
5. **Persistence**: The repository saves the domain entity to MongoDB.
6. **Response**: The persisted entity is mapped to a DTO and returned with `201 Created` status.

![Level 4 Backend](images/level4_process_view_us4.1.15_backend.svg)

---

## 5. Implementation

### API Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/complementary-tasks` | Create a new task record |
| GET | `/api/complementary-tasks` | Get all tasks (with optional filters) |
| GET | `/api/complementary-tasks/:id` | Get task by ID |
| GET | `/api/complementary-tasks/vve/:vveId` | Get tasks by VVE |
| GET | `/api/complementary-tasks/category/:categoryId` | Get tasks by category |
| GET | `/api/complementary-tasks/blocking/active` | Get active blocking tasks |
| PUT | `/api/complementary-tasks/:id` | Update task details |
| PATCH | `/api/complementary-tasks/:id/status` | Update task status |
| POST | `/api/complementary-tasks/:id/cancel` | Cancel a task |
| DELETE | `/api/complementary-tasks/:id` | Delete a task |

### Request/Response Examples

**Create Task Request:**
```json
POST /api/complementary-tasks
{
  "taskCategoryId": "CTC001",
  "vveId": "VVE-2024-001",
  "createdBy": "operator@port.com",
  "assignedStaff": ["staff001", "staff002"],
  "startTime": "2024-01-15T08:00:00Z",
  "endTime": "2024-01-15T10:00:00Z",
  "executionMode": "Blocking",
  "notes": "Scheduled hull inspection"
}
```

**Create Task Response:**
```json
{
  "message": "Complementary task created successfully",
  "data": {
    "taskRecordId": "task-uuid-12345",
    "taskCategoryId": "CTC001",
    "vveId": "VVE-2024-001",
    "createdBy": "operator@port.com",
    "assignedStaff": ["staff001", "staff002"],
    "startTime": "2024-01-15T08:00:00Z",
    "endTime": "2024-01-15T10:00:00Z",
    "status": "InProgress",
    "executionMode": "Blocking",
    "notes": "Scheduled hull inspection",
    "blocksCargoOperations": true,
    "durationMinutes": 120,
    "createdAt": "2024-01-15T07:30:00Z",
    "updatedAt": "2024-01-15T07:30:00Z"
  }
}
```

**Update Task Status Request:**
```json
PATCH /api/complementary-tasks/task-uuid-12345/status
{
  "status": "Completed",
  "endTime": "2024-01-15T09:45:00Z"
}
```

### Frontend Components

| Component | Description |
|-----------|-------------|
| `ComplementaryTasksListComponent` | Main list view with filtering and task management |
| `ComplementaryTasksListViewModel` | State management with signals and computed properties |
| `ComplementaryTaskRegisterComponent` | Form for creating new tasks |
| `ComplementaryTaskRegisterViewModel` | Creation form logic and validation |
| `ComplementaryTaskUpdateComponent` | Form for editing existing tasks |
| `ComplementaryTaskUpdateViewModel` | Update form logic and validation |
| `ComplementaryTaskService` | HTTP service for API communication |

### Error Handling

| Status Code | Description |
|-------------|-------------|
| 400 Bad Request | Invalid input data or validation failure |
| 401 Unauthorized | User not authenticated |
| 403 Forbidden | User lacks required permissions |
| 404 Not Found | Task record not found |
| 500 Internal Server Error | Unexpected server error |

---

## 6. Observations

### **Back-end Technology Stack**

* **Architectures:**
  * The primary back-end follows **Onion Architecture** principles to ensure a decoupled and testable system.
  * The OEM module is implemented as an independent and modular service.

* **Frameworks & Libraries:**
  * **Node.js & TypeScript:** Utilized for the **OEM back-end module** to ensure a scalable and type-safe environment.
  * **Express.js:** Web framework for RESTful API development.
  * **Mongoose:** Employed for object modelling and data persistence with MongoDB.
  * **TypeDI:** Dependency injection container for service management.
  * **Domain-Driven Design (DDD):** Implementation of **Entities**, **Value Objects**, **Aggregates**, and 
    **Repositories**.

* **Databases:**
  * **MongoDB:** NoSQL database used by the OEM module to store complementary task records with flexible schema.

### **Front-end Technology Stack**

* **Architecture:** A **modular and feature-based structure** designed for scalability, following Angular best practices.

* **Frameworks & Libraries:**
  * **Angular 17+:** The primary framework for the **Single Page Application (SPA)** with standalone components.
  * **Angular Signals:** Reactive state management for real-time UI updates.
  * **Angular Router:** Manages navigation within the application.
  * **Angular HttpClient:** Handles communication with the OEM REST API.

* **Design & UI:** **Angular Material** or custom CSS for consistent and responsive interface.

* **Internationalisation (i18n):** **ngx-translate** provides multilingual support for **English**, **Portuguese**, 
  and **Spanish**.

* **Coding Standards:** **TypeScript strict mode** and **ESLint** are adopted to ensure code quality and robustness.

### **Key Features**

* **Blocking Task Highlighting:** Tasks with `Blocking` execution mode and `InProgress` status are visually 
  highlighted in the UI to alert operators of potential cargo operation impacts.

* **Flexible Filtering:** The task list supports filtering by:
  * Task status (InProgress, Completed, Cancelled)
  * VVE ID (partial match)
  * Start date and end date
  * Blocking tasks only toggle

* **Real-time Updates:** The UI automatically refreshes after any task modification to ensure operators see 
  current state.

* **Audit Trail:** Each task record includes `createdAt` and `updatedAt` timestamps for tracking changes.

* **Duration Calculation:** Task duration in minutes is automatically calculated from start and end times.

### **Integration Points**

* **US 4.1.14 (Complementary Task Categories):** Task records reference categories defined in US 4.1.14.
* **VVE (Vessel Visit Execution):** Tasks are associated with specific vessel visits.
* **User Management:** Task creation records the operator who logged the task.
