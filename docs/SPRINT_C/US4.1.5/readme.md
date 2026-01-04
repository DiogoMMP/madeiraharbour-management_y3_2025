# US 4.1.5

## 1. Context

As a **Logistics Operator**, I need to identify **Vessel Visit Notifications (VVNs)** that do not yet have an 
**Operation Plan**, so that missing plans can be easily detected and generated. This functionality is critical 
for ensuring that all approved vessel visits have proper operational scheduling before they arrive at the port.

Without this capability, operators would need to manually cross-reference VVNs against existing operation plans, 
which is time-consuming and error-prone. This user story provides automated detection of planning gaps and 
enables bulk regeneration of operation plans using scheduling algorithms.

This user story belongs to **Sprint C** and is a core component of the **Operations & Execution Management (OEM)** 
module, working alongside the Operation Plan generation features (US 4.1.3, US 4.1.4).

### 1.1 List of issues

Analysis: ✅ Done

Design: ✅ Done

Implement: ✅ Done

Test: ✅ Done

---

## 2. Requirements

**As** a Logistics Operator,

**I want** to identify Vessel Visit Notifications (VVNs) that do not yet have an Operation Plan,

**So that** missing plans can be easily detected and generated.

### Acceptance Criteria

* ***AC01*** – The REST API must include an endpoint returning VVNs without an associated Operation Plan.
* ***AC02*** – The SPA must display these VVNs in a dedicated section or tab ("Missing Plans").
* ***AC03*** – If one or more VVNs of a given day are missing an Operation Plan, the operator must be able to 
trigger regeneration of all Operation Plans for that day using the selected scheduling algorithm.
* ***AC04*** – For regenerated plans, the system must record metadata such as creation date, author, and 
algorithm used.
* ***AC05*** – Operators must be warned that regeneration will overwrite any existing plans for that day as 
soon as they are confirmed.

### Dependencies

* **US 4.1.3 – Generate Operation Plans (Automatic)** – Provides the scheduling algorithms for plan generation.
* **US 4.1.4 – Generate Operation Plans (Manual)** – Provides manual plan creation capabilities.
* **VVN Management (Main Backend)** – Provides the list of approved vessel visit notifications.

---

## 3. Analysis

This User Story focuses on identifying gaps in operational planning by comparing approved VVNs from the main 
backend with existing Operation Plans stored in the OEM module. The goal is to provide operators with a clear 
view of which vessels still need planning and enable efficient bulk plan generation.

### Key Concepts

**VVN (Vessel Visit Notification)**: A notification submitted by shipping agents containing vessel details, 
expected arrival/departure dates, and cargo manifest information. VVNs are managed by the main C# backend 
and exposed via internal API.

**Operation Plan**: A detailed schedule of operations (Preparing, Unloading, Loading) for a vessel visit, 
including resource assignments, time windows, and staff allocation. Stored in MongoDB by the OEM module.

**Missing Plan Detection**: The process of comparing VVN IDs from the main backend against Operation Plans 
in the OEM database to identify which vessels lack operational schedules.

### Domain Model

```
┌─────────────────────────────────────────────────────────────────┐
│                    VVN (from Main Backend)                       │
├─────────────────────────────────────────────────────────────────┤
│  - vvnId: string (unique identifier)                            │
│  - imo: string (vessel IMO number)                              │
│  - vesselName: string                                           │
│  - expectedArrivalDate: IDateDTO                                │
│  - expectedDepartureDate: IDateDTO                              │
│  - status: string (Pending | Approved | Rejected)               │
│  - assignedDock: string                                         │
│  - cargoManifest: CargoManifestDTO                              │
└─────────────────────────────────────────────────────────────────┘
                              ↓
                    [Comparison Logic]
                              ↓
┌─────────────────────────────────────────────────────────────────┐
│                    OperationPlan (OEM Module)                    │
├─────────────────────────────────────────────────────────────────┤
│  - id: string (auto-generated)                                  │
│  - imo: string (vessel IMO - links to VVN)                      │
│  - day: IDateDTO                                                │
│  - author: string                                               │
│  - algorithm: string (scheduling algorithm used)                │
│  - createdAt: IDateDTO                                          │
│  - docks: IDockDTO[]                                            │
│  - resources: IResourceDTO[]                                    │
│  - staff: IStaffDTO[]                                           │
│  - operations: IOperationDTO[]                                  │
│  - groupId: string (batch identifier)                           │
└─────────────────────────────────────────────────────────────────┘
```

### Business Rules

1. **Only Approved VVNs** are considered for missing plan detection (status = "Approved").
2. **IMO-based Matching**: VVNs are matched to Operation Plans by their IMO number.
3. **Date Filtering**: Missing plans can be filtered by specific day (arrival date).
4. **Regeneration Warning**: Users must confirm before regeneration overwrites existing plans.
5. **Metadata Recording**: All regenerated plans include author, algorithm, and creation timestamp.

---

## 4. Design

### Level 1 – Process View

This functionality allows the **Logistics Operator** to identify VVNs without operation plans and trigger 
plan regeneration. The process ensures operational gaps are detected and addressed efficiently.

The workflow begins when the operator accesses the "Missing Plans" section. The system fetches approved 
VVNs from the main backend, compares them against existing operation plans, and displays those without 
plans. The operator can filter by date, select a scheduling algorithm, and trigger regeneration with 
appropriate warnings.

![Level 1 US 4.1.5](images/level1_process_view_us4.1.5.svg)

### Level 2 – Process View

This view illustrates the interaction between the **Logistics Operator**, the **Visualization (UI)**, 
the **Information Management (OEM)** backend, and the **Main Backend (C#)**.

The process covers four main phases:
1. **Detection**: Fetching VVNs and comparing against existing Operation Plans.
2. **Display**: Showing VVNs without plans in a dedicated section with filtering.
3. **Configuration**: Selecting date, dock, algorithm, and confirming regeneration.
4. **Regeneration**: Deleting existing plans and generating new ones with metadata.

![Level 2 US 4.1.5](images/level2_process_view_us4.1.5.svg)

### Level 3 – Process View Frontend

This process view details the interaction between the **Logistics Operator** and the **Single Page 
Application (SPA)** to manage missing operation plans.

#### Phase 1: Missing VVNs Detection

* **Initialization**: When the operator accesses the "Missing Plans" section, the **View** triggers 
  initialization via `ngOnInit()`.
* **Data Request**: The **ViewModel** calls `getVVNsWithoutOperationPlan()` from the **VvnsService**.
* **VVN Details Fetch**: After getting VVN IDs without plans, the service fetches full VVN details 
  via `getAllVVNs()`.
* **UI Update**: The filtered list of VVNs without plans is displayed with vessel details and 
  expected arrival dates.

#### Phase 2: Date and Dock Selection

* **Date Filter**: The operator selects a specific date to filter VVNs by expected arrival.
* **Dock Selection**: The operator selects an approved dock for the selected date.
* **Refresh**: The system reloads the list filtered by the selected criteria.

#### Phase 3: Regeneration Configuration

* **Algorithm Selection**: The operator selects a scheduling algorithm (Optimal, Evolutionary, Heuristic).
* **Parameter Configuration**: For genetic algorithms, additional parameters (population size, 
  generations, time limit) can be configured.
* **Warning Display**: The system warns that regeneration will overwrite existing plans.

#### Phase 4: Plan Regeneration

* **Confirmation**: The operator confirms the regeneration action.
* **Cleanup**: Existing plans for the day/dock are deleted via `cleanup-plans` endpoint.
* **Generation**: New plans are generated using the selected algorithm.
* **Feedback**: Success or error notification is displayed.

![Level 3 Frontend](images/level3_process_view_us4.1.5_frontend.svg)

### Level 3 – Process View Backend

The backend implementation for **US 4.1.5** provides the RESTful infrastructure to identify VVNs 
without operation plans and support bulk plan regeneration.

**Endpoints:**

* **GET /api/vvns/without-plan**: Returns all VVN IDs that don't have operation plans.
  - Fetches approved VVNs from main backend (internal API with API key).
  - Queries MongoDB for existing operation plans.
  - Returns the difference (VVNs without matching plans).

* **GET /api/vvns/without-plan/day**: Returns VVN IDs without plans for a specific day.
  - Query params: `day`, `month`, `year`.
  - Filters by expected arrival date.

* **POST /api/vvns/cleanup-plans**: Checks and cleans up operation plans for regeneration.
  - Body: `{ day, month, year, dockId }`.
  - Deletes existing plans for the day/dock combination.
  - Returns count of deleted plans.

* **POST /api/vvns/regenerate-plans**: Triggers regeneration of plans for a day.
  - Body includes: day, month, year, author, algorithm, dockId, craneCount, etc.
  - Records metadata (author, algorithm, createdAt) in generated plans.

![Level 3 Backend](images/level3_process_view_us4.1.5_backend.svg)

### Level 4 – Process View Frontend

This level provides a detailed implementation view of the frontend flow for the "Missing Plans" feature.

The frontend architecture follows these principles:

* **Authorization & Routing**: The `RoleGuard` ensures only **Logistics Operators** or **Admins** 
  can access the Missing Plans section.
* **State Management**: The `MissingPlansViewModel` extends `OperationPlansGenerateMultiCraneViewModel` 
  to reuse scheduling logic while adding missing-plan-specific functionality.
* **Reactive Updates**: BehaviorSubjects manage state for VVN lists, filters, loading states, and 
  error messages.
* **Service Integration**: `VvnsService` handles all API communication with the OEM backend.

#### Key Components

| Component | Description |
|-----------|-------------|
| `MissingPlansComponent` | Main container component for the Missing Plans view |
| `MissingPlansViewModel` | State management and business logic |
| `VvnsService` | HTTP service for VVN and regeneration endpoints |
| `OperationPlansService` | HTTP service for operation plan CRUD |

![Level 4 Frontend](images/level4_process_view_us4.1.5_frontend.svg)

### Level 4 – Process View Backend

This level provides a detailed implementation view of the backend flow for missing plan detection 
and regeneration.

**Architecture Components:**

* **VVNController**: Handles HTTP routing for VVN-related endpoints.
* **VVNService**: Coordinates business logic for VVN operations.
  - Fetches VVNs from main backend via internal API (requires `X-Internal-Api-Key` header).
  - Compares VVN IMOs against existing Operation Plans.
  - Handles cleanup and regeneration coordination.
* **OperationPlanRepo**: MongoDB repository for Operation Plans.
* **Main Backend (C#)**: Source of truth for VVN data, accessed via internal API.

**Internal API Communication:**

The OEM module communicates with the main C# backend using:
- **Endpoint**: `GET /api/VesselVisitNotification/internal`
- **Authentication**: `X-Internal-Api-Key` header
- **SSL**: Disabled verification for development (self-signed certificates)

**Metadata Recording:**

When plans are generated/regenerated, the following metadata is recorded:
- `author`: User who triggered the generation
- `algorithm`: Scheduling algorithm used (Optimal, Evolutionary, Heuristic)
- `createdAt`: Timestamp of plan creation
- `groupId`: Batch identifier for plans generated together

![Level 4 Backend](images/level4_process_view_us4.1.5_backend.svg)

---

## 5. Implementation

### API Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/vvns` | Get all approved VVNs |
| GET | `/api/vvns/approved` | Get approved VVNs only |
| GET | `/api/vvns/without-plan` | Get VVN IDs without operation plans |
| GET | `/api/vvns/without-plan/day` | Get VVN IDs without plans for specific day |
| POST | `/api/vvns/cleanup-plans` | Delete plans for day/dock before regeneration |
| POST | `/api/vvns/regenerate-plans` | Trigger plan regeneration for a day |

### Request/Response Examples

**Get VVNs Without Plans:**
```json
GET /api/vvns/without-plan

Response: 200 OK
{
  "vvnIds": ["VVN-001", "VVN-002", "VVN-003"]
}
```

**Get VVNs Without Plans for Specific Day:**
```json
GET /api/vvns/without-plan/day?day=15&month=1&year=2026

Response: 200 OK
{
  "day": 15,
  "month": 1,
  "year": 2026,
  "vvnIds": ["VVN-001", "VVN-002"]
}
```

**Cleanup Plans Before Regeneration:**
```json
POST /api/vvns/cleanup-plans
{
  "day": 15,
  "month": 1,
  "year": 2026,
  "dockId": "DOCK-A1"
}

Response: 200 OK
{
  "deleted": 3,
  "message": "Deleted 3 operation plans for 15/1/2026 at dock DOCK-A1"
}
```

**Regenerate Plans:**
```json
POST /api/vvns/regenerate-plans
{
  "day": 15,
  "month": 1,
  "year": 2026,
  "author": "operator@port.com",
  "algorithm": "Evolutionary",
  "dockId": "DOCK-A1",
  "craneCount": 2,
  "populationSize": 100,
  "maxGenerations": 50,
  "timeLimitSeconds": 30
}

Response: 200 OK
{
  "success": true,
  "message": "Generated 5 operation plans",
  "generatedCount": 5,
  "algorithm": "Evolutionary",
  "groupId": "GP-123"
}
```

### Frontend Components

| Component | Description |
|-----------|-------------|
| `MissingPlansComponent` | Main view component (`missing-plans.component.ts`) |
| `MissingPlansViewModel` | State management (`missing-plans.view-model.ts`) |
| `VvnsService` | API service (`missing-plans.service.ts`) |

### Key UI Features

1. **VVN List Table**: Displays VVNs without plans with columns for:
   - VVN ID
   - Vessel Name
   - IMO Number
   - Expected Arrival Date
   - Assigned Dock
   - Actions (View Details)

2. **Filter Controls**:
   - Date picker for filtering by expected arrival
   - Dock selector (populated with approved docks for selected date)
   - Show all / Show filtered toggle

3. **Regeneration Panel**:
   - Algorithm selector (Optimal, Evolutionary, Heuristic)
   - Genetic algorithm parameters (when applicable)
   - Warning message about overwriting existing plans
   - Confirm/Cancel buttons

4. **Status Indicators**:
   - Loading spinner during API calls
   - Success/Error notifications
   - Count of VVNs without plans

### Error Handling

| Status Code | Description |
|-------------|-------------|
| 400 Bad Request | Invalid query parameters (day, month, year) |
| 401 Unauthorized | User not authenticated |
| 403 Forbidden | User lacks LogisticsOperator or Admin role |
| 500 Internal Server Error | Backend error (main API unreachable, etc.) |

---

## 6. Observations

### **Back-end Technology Stack**

* **Architectures:**
  * The OEM module follows **Onion Architecture** principles.
  * Communication with main backend uses internal API with API key authentication.

* **Frameworks & Libraries:**
  * **Node.js & TypeScript:** Backend runtime for the OEM module.
  * **Express.js:** Web framework for RESTful API.
  * **Mongoose:** ODM for MongoDB operations.
  * **TypeDI:** Dependency injection container.
  * **node-fetch:** HTTP client for main backend communication.

* **Databases:**
  * **MongoDB:** Stores Operation Plans in the OEM module.
  * **SQL Server (Main Backend):** Source of VVN data.

### **Front-end Technology Stack**

* **Frameworks & Libraries:**
  * **Angular 17+:** SPA framework with standalone components.
  * **RxJS:** Reactive programming with BehaviorSubjects.
  * **Angular HttpClient:** API communication.

* **State Management:**
  * `MissingPlansViewModel` extends base generation ViewModel for code reuse.
  * BehaviorSubjects for reactive state updates.

### **Security Considerations**

* **API Key Authentication**: Backend-to-backend communication uses `X-Internal-Api-Key` header.
* **Role-Based Access**: Endpoints protected with `authorize([Role.LogisticsOperator, Role.Admin])`.
* **SSL Configuration**: Development mode allows self-signed certificates.

### **Key Features**

* **Automatic Detection**: System automatically identifies VVNs without operation plans.
* **Date-based Filtering**: Filter missing plans by expected arrival date.
* **Bulk Regeneration**: Generate multiple operation plans with a single action.
* **Metadata Recording**: All generated plans include audit metadata.
* **Overwrite Warning**: Clear warning before regeneration to prevent accidental data loss.

### **Integration Points**

* **Main Backend (C#)**: Provides VVN data via internal API endpoint.
* **US 4.1.3 (Automatic Generation)**: Scheduling algorithms for plan generation.
* **US 4.1.4 (Manual Generation)**: Alternative manual plan creation.
* **Operation Plans Module**: CRUD operations for generated plans.

### **Performance Considerations**

* **Batch Operations**: Plans are generated and deleted in batches for efficiency.
* **API Caching**: VVN data could be cached to reduce main backend load.
* **Timeout Handling**: 10-second timeout on main backend requests prevents hanging.

### **Future Enhancements**

* **Scheduled Detection**: Automatic periodic check for missing plans.
* **Email Notifications**: Alert operators when new VVNs lack plans.
* **Partial Regeneration**: Regenerate only missing plans without affecting existing ones.
* **Plan Comparison**: Compare regenerated plans against previous versions.
