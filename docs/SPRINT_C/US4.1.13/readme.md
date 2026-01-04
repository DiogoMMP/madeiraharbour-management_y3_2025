# US 4.1.13 – Manage Incidents

## 1. Context

The purpose of this task is to enable **Administrators** to assign or update internal authorization roles for users authenticated via the external IAM provider.  
This ensures that each user can only access features appropriate to their responsibilities and reinforces the system's role-based access control (RBAC) model.  
This task belongs to **Sprint B** and builds upon the authentication features introduced in Sprint B (US 3.2.1 → US 3.2.4).

### 1.1 List of issues

Analysis: ✅ Done  
Design: ✅ Done  
Implement: ✅ Done  
Test: ✅ Done  

---

## 2. Requirements

**As** a Logistics Operator,  
**I want** to record and manage incidents that affect the execution of port operations,  
**So that** delays and operational disruptions can be accurately tracked, scoped, and analyzed.

### Acceptance Criteria

* ***AC01***  CRUD operations for incidents must be available via the REST API.
* ***AC02***  The SPA must allow:
* * Filtering and listing incidents by vessel, date range, severity, or status (active/resolved).
* * Quickly associating or detaching affected VVEs.  
* * Highlighting active incidents that are currently impacting operations.
* ***AC03***  Each incident record must include: a unique generated ID, a reference to its Incident Type,  start and end timestamps (allowing ongoing incidents to be marked as active), a severity level (e.g., minor, major, critical), a free-text description, a responsible user (the creator).
* ***AC04***  An incident may affect: (i) all ongoing VVEs; (ii) specific VVEs (manually selected); or (iii) upcoming VVEs (planned for later execution on the same day or period).
* ***AC05***  When an incident is marked as resolved (i.e., end time is set), its duration must be computed automatically.


### Dependencies

* **US 4.1.12 – Manage Incident Types** 
* **US 4.1.7 – Create VVE Record**

---

### Client Clarifications

> **[US 4.1.13](https://moodle.isep.ipp.pt/mod/forum/discuss.php?d=2469)**
>
> The client explains that "upcoming VVEs" refers to VVEs that are created (e.g., via US 4.1.7) while an incident is already ongoing. Ideally, the system should prompt the user upon the creation of a new VVE to ask if it is affected by the ongoing incident. If not, the operator must be able to manually add or remove the created VVE from the list of VVEs affected by the incident later.

> **[Incident and Incident Type](https://moodle.isep.ipp.pt/mod/forum/discuss.php?d=2287)**
> 
> The client clarifies that the severity classification defined in the Incident Type acts as a predefined value. However, the system must allow this severity to be adjusted in specific Incident Records by the responsible user to reflect the real, contextualised impact of a particular occurrence.


---

## 3. Analysis

![Incidents Domain Model](../../global_artifacts/analysis/images/1.13_incident_type.svg)

## 4. Design

### Level 1 – Process View

![Level 1 - Process View US4.1.12](images/level1_process_view_us4.1.12.svg)

### Level 2 – Process View

![Level 2 - Process View US4.1.12](images/level2_process_view_us4.1.12.svg)

### Level 3 – Process View Frontend

![Level 3 - Frontend](images/level3_process_view_us4.1.12_frontend.svg)

### Level 3 – Process View Backend


![Level 3 Backend](images/level3_process_view_us4.1.12_backend.svg)

### Level 4 – Process View Frontend


![Level 4 Frontend](images/level4_process_view_us4.1.12_frontend.svg)

### Level 4 – Process View Backend


![Level 4 Backend](images/level4_process_view_us4.1.12_backend.svg)

---

## 5. Implementation

### 5.1 Backend Implementation

The backend implementation follows the design specified in the sequence diagrams. The **Operations & Execution Management (OEM)** module provides comprehensive CRUD endpoints for incident management with validation and conflict detection.

#### REST API Endpoints

**POST /oem-api/incidents** - Creates a new incident

**Request:**
- **Headers:** 
  - `Authorization: Bearer <token>` (JWT token required)
  - `Content-Type: application/json`
- **Body:**
```json
{
  "incidentTypeId": "TYPE-001",
  "startTime": "2026-01-04T10:00:00Z",
  "endTime": "2026-01-04T12:00:00Z",
  "severity": "Major",
  "description": "Crane malfunction at Dock 1",
  "affectedVves": ["2026-APRAM-VVE000001", "2026-APRAM-VVE000002"],
  "status": "Active"
}
```

**Response (Success - 201 Created):**
```json
{
  "message": "Incident created successfully",
  "data": {
    "id": "INC-2026-00001",
    "incidentTypeId": "TYPE-001",
    "startTime": "2026-01-04T10:00:00Z",
    "endTime": "2026-01-04T12:00:00Z",
    "severity": "Major",
    "description": "Crane malfunction at Dock 1",
    "creatorId": "operator-1",
    "affectedVves": ["2026-APRAM-VVE000001", "2026-APRAM-VVE000002"],
    "duration": 120,
    "status": "Active"
  }
}
```

**GET /oem-api/incidents** - Lists all incidents with optional filters

**Query Parameters:**
- `vveId` - Filter by affected VVE
- `startDate` - Filter by date range (start)
- `endDate` - Filter by date range (end)
- `severity` - Filter by severity level
- `status` - Filter by status (Active/Resolved)

**Response (Success - 200 OK):**
```json
{
  "count": 2,
  "data": [
    {
      "id": "INC-2026-00001",
      "incidentTypeId": "TYPE-001",
      "startTime": "2026-01-04T10:00:00Z",
      "severity": "Major",
      "status": "Active",
      "affectedVves": ["2026-APRAM-VVE000001"]
    }
  ]
}
```

**GET /oem-api/incidents/:id** - Gets incident by ID

**Response (Success - 200 OK):**
```json
{
  "id": "INC-2026-00001",
  "incidentTypeId": "TYPE-001",
  "startTime": "2026-01-04T10:00:00Z",
  "endTime": "2026-01-04T12:00:00Z",
  "severity": "Major",
  "description": "Crane malfunction at Dock 1",
  "creatorId": "operator-1",
  "affectedVves": ["2026-APRAM-VVE000001"],
  "duration": 120,
  "status": "Active"
}
```

**PUT /oem-api/incidents/:id** - Updates an existing incident

**Request:**
- **URL Parameter:** `id` - The incident ID (e.g., `INC-2026-00001`)
- **Headers:** Same as POST
- **Body:** Same structure as POST (all fields optional except those being updated)

**Response (Success - 200 OK):**
```json
{
  "message": "Incident updated successfully",
  "data": {
    "id": "INC-2026-00001",
    "incidentTypeId": "TYPE-001",
    "startTime": "2026-01-04T10:00:00Z",
    "endTime": "2026-01-04T14:00:00Z",
    "severity": "Critical",
    "description": "Updated description",
    "creatorId": "operator-1",
    "affectedVves": ["2026-APRAM-VVE000001", "2026-APRAM-VVE000003"],
    "duration": 240,
    "status": "Resolved"
  }
}
```

**DELETE /oem-api/incidents/:id** - Deletes an incident

**Response (Success - 204 No Content)**

**Error Responses:**
- **400 Bad Request:** Missing required fields, invalid data, or validation errors
- **401 Unauthorized:** Authentication required
- **403 Forbidden:** Insufficient permissions (requires LogisticsOperator or Admin role)
- **404 Not Found:** Incident or related entity not found
- **500 Internal Server Error:** Unexpected error (logged for debugging)

**Authorization:**
- Requires authentication via JWT token
- Requires `LogisticsOperator` or `Admin` role

#### Service Layer

The `IncidentsService` implements CRUD operations with the following key features:

1. **Create Incident:**
   - Generates unique incident ID in format `INC-YYYY-NNNNN`
   - Validates incident type exists
   - Validates VVE IDs exist
   - Sets creator ID from authenticated user
   - Calculates duration if end time is provided
   - Persists to MongoDB

2. **Update Incident:**
   - Loads existing incident
   - Validates updated data
   - Recalculates duration if end time changes
   - Validates status transitions (Active → Resolved)
   - Maintains audit trail

3. **List Incidents:**
   - Supports filtering by VVE, date range, severity, status
   - Returns paginated results
   - Sorts by start time (most recent first)

4. **Get by ID:**
   - Retrieves single incident with full details
   - Returns 404 if not found

5. **Delete Incident:**
   - Validates incident exists
   - Removes from database
   - Returns success confirmation

**Key Features:**
- **Duration Calculation:** Automatically computes duration in minutes when end time is set
- **VVE Association:** Supports associating multiple VVEs with an incident
- **Status Management:** Tracks Active/Resolved status
- **Severity Adjustment:** Allows override of incident type default severity
- **Audit Trail:** Records creator ID and timestamps

#### Domain Model

**Incident Entity:**
```typescript
class Incident {
  id: string;                    // INC-YYYY-NNNNN
  incidentTypeId: string;        // Reference to IncidentType
  startTime: Date;               // Incident start timestamp
  endTime?: Date;                // Incident end timestamp (optional)
  severity: SeverityLevel;       // Minor, Major, Critical
  description: string;           // Free-text description
  creatorId: string;             // User who created the incident
  affectedVves: string[];        // Array of VVE IDs
  duration?: number;             // Duration in minutes (computed)
  status: IncidentStatus;        // Active, Resolved
}
```

**Value Objects:**
- `SeverityLevel`: Enum (MINOR, MAJOR, CRITICAL)
- `IncidentStatus`: Enum (ACTIVE, RESOLVED)

#### Repository Layer

The `IncidentsRepo` uses MongoDB with Mongoose:
- Collection: `incidents`
- Indexes: `id` (unique), `startTime`, `status`, `affectedVves`
- Supports full CRUD operations with filtering

### 5.2 Frontend Implementation

The frontend implementation follows the MVVM (Model-View-ViewModel) pattern and provides comprehensive incident management interfaces.

#### Files Created/Modified

**New Files:**
- `frontend/src/app/features/incidents/components/create/incidents-create.component.ts`
- `frontend/src/app/features/incidents/components/create/incidents-create.component.html`
- `frontend/src/app/features/incidents/components/create/incidents-create.component.css`
- `frontend/src/app/features/incidents/components/create/incidents-create.view-model.ts`
- `frontend/src/app/features/incidents/components/update/incidents-update.component.ts`
- `frontend/src/app/features/incidents/components/update/incidents-update.component.html`
- `frontend/src/app/features/incidents/components/update/incidents-update.component.css`
- `frontend/src/app/features/incidents/components/update/incidents-update.view-model.ts`
- `frontend/src/app/features/incidents/components/list/incidents-list.component.ts`
- `frontend/src/app/features/incidents/components/list/incidents-list.component.html`
- `frontend/src/app/features/incidents/components/list/incidents-list.component.css`
- `frontend/src/app/features/incidents/components/list/incidents-list.view-model.ts`
- `frontend/src/app/features/incidents/services/incidents.service.ts`
- `frontend/src/app/features/incidents/models/incident.model.ts`
- `frontend/src/app/features/incidents/dto/incident.dto.ts`
- `frontend/cypress/e2e/incidents/incidents.create.cy.ts`
- `frontend/cypress/e2e/incidents/incidents.update.cy.ts`
- `frontend/cypress/e2e/incidents/incidents.list.cy.ts`

**Modified Files:**
- `frontend/src/app/features/incidents/incidents.routes.ts` - Added routes for create, update, list
- `frontend/public/i18n/en.json` - Added incident-related translations
- `frontend/public/i18n/pt.json` - Added incident-related translations
- `frontend/public/i18n/es.json` - Added incident-related translations

#### Architecture

**ViewModel Pattern**

Each component has a dedicated ViewModel managing state using RxJS BehaviorSubjects:

**Create ViewModel:**
- `isLoading$` - Loading state for dependencies (incident types, VVEs)
- `isSaving$` - Saving state during incident creation
- `incidentTypes$` - Available incident types
- `availableVves$` - Available VVEs for association
- Form field subjects: `incidentTypeId$`, `startTime$`, `endTime$`, `severity$`, `description$`, `affectedVves$`, `status$`

**Update ViewModel:**
- Same as Create ViewModel plus:
- `incidentId$` - Current incident ID
- Loads existing incident data and populates form

**List ViewModel:**
- `isLoading$` - Loading state
- `data$` - All incidents
- `filteredData$` - Filtered results based on user criteria
- Filter subjects: `filterVveId$`, `filterStartDate$`, `filterEndDate$`, `filterSeverity$`, `filterStatus$`, `filterIncidentTypeId$`

**Key Features:**

1. **Create Incident**
   - **Form Fields:**
     - Incident Type (dropdown, required)
     - Start Time (datetime-local, required, defaults to current time)
     - End Time (datetime-local, optional)
     - Severity (dropdown, required: Minor/Major/Critical)
     - Status (dropdown, required: Active/Resolved)
     - Description (textarea, optional)
     - Affected VVEs (checkboxes, multi-select)
   
   - **Validation:**
     - Required fields enforced
     - End time must be after start time
     - At least one field must be filled
   
   - **User Feedback:**
     - Loading indicators during dependency fetch
     - Real-time validation feedback
     - Success/error notifications
     - Automatic redirect to list after creation

2. **Update Incident**
   - **Navigation:** Accessed via Edit button in list view
   - **Flow:** List → Click Edit → Update Form (pre-populated)
   - **Editable Fields:** All fields from create form
   - **Read-Only Display:** Incident ID, Creator ID
   - **Duration Display:** Automatically calculated and displayed
   - **VVE Management:** Add/remove VVEs via checkboxes
   - **Status Change:** Can mark as Resolved by setting end time

3. **List Incidents**
   - **Table Columns:**
     - ID
     - Type
     - Severity (with color coding)
     - Status (with color coding)
     - Start Time
     - End Time
     - Duration (minutes)
     - Affected VVEs (count)
     - Actions (Edit, Delete)
   
   - **Filters:**
     - VVE ID (text input)
     - Start Date (date picker)
     - End Date (date picker)
     - Severity (dropdown)
     - Status (dropdown)
     - Incident Type (text input)
   
   - **Features:**
     - Clear Filters button
     - Active incidents highlighted visually
     - Client-side filtering for performance
     - Real-time filter updates
     - Responsive table design

4. **Service Layer**

```typescript
// IncidentsService methods
create(dto: IncidentInputDto): Observable<IncidentResponse>
getAll(): Observable<IncidentListResponse>
getById(id: string): Observable<IncidentDto>
update(id: string, dto: IncidentInputDto): Observable<IncidentResponse>
delete(id: string): Observable<void>
```

All methods use `withCredentials: true` for authentication.

5. **Routing**

```typescript
// incidents.routes.ts
{
  path: 'incidents',
  children: [
    { path: '', component: IncidentsListComponent },
    { path: 'create', component: IncidentsCreateComponent },
    { path: 'update/:id', component: IncidentsUpdateComponent }
  ],
  canActivate: [AuthGuard],
  data: { roles: ['LogisticsOperator', 'Admin'] }
}
```

6. **Internationalization**

Full support for English, Portuguese, and Spanish:
- Form labels and placeholders
- Validation messages
- Success/error notifications
- Table headers and buttons
- Filter labels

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
  * **Mongoose:** Employed in the **OEM module** for object modelling and data persistence with MongoDB.
  * **Domain-Driven Design (DDD):** Implementation of lightweight **DDD patterns**, including **Entities**, **Value Objects**, and **Repositories**.

* **Databases:**
  * A relational database (e.g. SQL Server) for core business logic.
  * **MongoDB:** A NoSQL database used exclusively by the **OEM module** to store incident records and operational execution data.

### **Front-end Technology Stack**

* **Architecture:** A **modular and feature-based structure** designed for scalability, following Angular best practices.
* **Frameworks & Libraries:**
  * **Angular:** The primary framework for the **Single Page Application (SPA)**.
  * **Angular Router:** Manages navigation within the application.
  * **Angular HttpClient:** Handles communication with both back-end **REST APIs**.
  * **RxJS:** Used extensively for reactive programming and state management via BehaviorSubjects.

* **Design & UI:** **Angular Material** and custom CSS provide a consistent and responsive interface.
* **Internationalisation (i18n):** **ngx-translate** provides multilingual support for **English**, **Portuguese**, and **Spanish**.
* **Development Setup:**
  * **Node.js & npm:** For dependency management and build automation.
  * **Angular CLI:** Used for project generation and development tasks.

* **Coding Standards:** **TypeScript strict mode** and **ESLint** are adopted to ensure code quality and robustness.

