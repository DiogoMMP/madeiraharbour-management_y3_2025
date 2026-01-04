# US 4.1.4 – Update Operation Plans

## 1. Context

The Logistics Operator needs the ability to manually update the Operation Plan of a given Vessel Visit Notification (VVN) to accommodate last-minute adjustments, such as changes in resource allocation or timing. This user story focuses on providing the necessary functionality in both the REST API and the Single Page Application (SPA) to facilitate these updates while ensuring data integrity and consistency.

### 1.1 List of issues

Analysis: ✅ Done  
Design: ✅ Done  
Implement: ✅ Done  
Test: ✅ Done

---

## 2. Requirements

**As** a Logistics Operator,,  
**I want** to manually update the Operation Plan of a given VVN,  
**So that** last-minute adjustments (e.g., resource or timing changes) can be made when needed.  

### Acceptance Criteria

* ***AC01***  The REST API must provide update endpoints.  
* ***AC02***  The SPA must allow editing key plan fields (e.g., crane assignment, start/end time, staff).  
* ***AC03***  Changes must be validated and logged (date, author, reason for change).
* ***AC04***  The system must alert the user if the updated plans introduce possible inconsistencies with related VVNs and resource availability (e.g., cranes or staff).  

### Dependencies

* US 4.1.2 — Generate Operation Plans for Vessel Visit Notifications (VVNs)

---

## 3. Analysis

**Same as US4.1.2**

## 4. Design

![Level 3 Backend](../../SPRINT_C/US4.1.4/images/level3_process_view_Backend.svg)

![Level 3 Frontend](../../SPRINT_C/US4.1.4/images/level3_process_view_frontend.svg)

![Level 4 Frontend](../../SPRINT_C/US4.1.4/images/level4_process_view_frontend.svg)

![Level 4 Backend](../../SPRINT_C/US4.1.4/images/level4_process_view_Backend.svg)

## 5. Implementation

### 5.1 Backend Implementation

The backend implementation follows the design specified in the sequence diagrams. The **Operations & Execution Management (OEM)** module provides a dedicated endpoint for updating operation plans with comprehensive validation and conflict detection.

#### REST API Endpoint

**PUT /api/operationplans/update/:id** - Updates an existing operation plan

**Request:**
- **URL Parameter:** `id` - The operation plan ID (e.g., `OP-2026-00001`)
- **Headers:** 
  - `Authorization: Bearer <token>` (JWT token required)
  - `Content-Type: application/json`
- **Body:**
```json
{
  "day": { "day": 6, "month": 1, "year": 2026 },
  "docks": [{ "dockId": "D-00001" }],
  "resources": [
    {
      "resourceId": "crane-1",
      "dockId": "D-00001",
      "assignedStaffId": "staff-1"
    }
  ],
  "staff": [
    {
      "staffId": "staff-1",
      "dockId": "D-00001",
      "assignedResourceId": "crane-1"
    }
  ],
  "operations": [
    {
      "imo": "1234567",
      "operationType": "Loading",
      "dockId": "D-00001",
      "timeWindow": { "startHour": 8, "endHour": 12 },
      "assignedResourceId": "crane-1",
      "assignedStaffId": "staff-1"
    }
  ],
  "changeReason": "Updated time window due to weather conditions"
}
```

**Response (Success - 200 OK):**
```json
{
  "id": "OP-2026-00001",
  "imo": "1234567",
  "day": { "day": 6, "month": 1, "year": 2026 },
  "author": "original-author-id",
  "algorithm": "Heuristic",
  "docks": [...],
  "resources": [...],
  "staff": [...],
  "operations": [...],
  "createdAt": { "day": 1, "month": 1, "year": 2026 },
  "changeLogs": [
    {
      "changedBy": "current-user-id",
      "changedAt": { "day": 4, "month": 1, "year": 2026 },
      "reason": "Updated time window due to weather conditions"
    }
  ]
}
```

**Error Responses:**
- **400 Bad Request:** Missing required fields, invalid data, or conflicts detected
- **401 Unauthorized:** Authentication required
- **403 Forbidden:** Insufficient permissions (requires LogisticsOperator or Admin role)
- **404 Not Found:** Operation plan not found

**Authorization:**
- Requires authentication via JWT token
- Requires `LogisticsOperator` or `Admin` role

#### Service Layer

The `OperationPlanService` implements the `updateOperationPlan` method with the following logic:

1. **Load Existing Plan:** Retrieves the current plan from the repository
2. **Merge Updates:** Preserves non-updatable fields (id, original author, algorithm, createdAt, groupId) while applying updates to:
   - `day` - Operation date
   - `imo` - Vessel IMO (if vessel change is needed)
   - `docks` - Assigned docks
   - `resources` - Resource allocations
   - `staff` - Staff assignments
   - `operations` - Detailed operation sequence

3. **Conflict Detection:** Validates the updated plan against other plans on the same day within the same group to detect:
   - Resource conflicts (same resource assigned to overlapping time windows)
   - Staff conflicts (same staff assigned to overlapping time windows)
   - Dock conflicts (same dock used for overlapping operations)

4. **Change Log:** Appends a change log entry with:
   - `changedBy` - ID of the user who made the update
   - `changedAt` - Date of the update
   - `reason` - Justification provided by the user

5. **Persistence:** Saves the updated plan to MongoDB while preserving the original ID

**Key Features:**
- **Non-updatable Field Preservation:** Original author, algorithm, creation date, and group ID cannot be changed
- **Validation:** Ensures at least one updatable field is provided
- **Change Reason Requirement:** Enforces that all updates include a justification
- **Conflict Detection:** Prevents resource/staff double-booking within the same day and group

#### Repository Layer

The `OperationPlanRepo` uses the existing `save` method to update the plan in MongoDB. The `findById` method is used to retrieve the current plan before updating.

### 5.2 Frontend Implementation

The frontend implementation follows the MVVM (Model-View-ViewModel) pattern and provides a comprehensive form-based interface for editing operation plans.

#### Files Created/Modified

**New Files:**
- `frontend/src/app/features/operation_plans/components/edit/operation_plans-edit.component.ts`
- `frontend/src/app/features/operation_plans/components/edit/operation_plans-edit.component.html`
- `frontend/src/app/features/operation_plans/components/edit/operation_plans-edit.component.css`
- `frontend/src/app/features/operation_plans/components/edit/operation_plans-edit.view-model.ts`
- `frontend/src/app/features/operation_plans/components/edit/operation_plans-edit.view-model.spec.ts`
- `frontend/src/app/features/operation_plans/components/edit/operation_plans-edit.component.spec.ts`
- `frontend/cypress/e2e/operation_plans/operation_plans-edit.cy.ts`

**Modified Files:**
- `frontend/src/app/features/operation_plans/services/operation_plans.service.ts` - Added `updateOperationPlan` method
- `frontend/src/app/features/operation_plans/operation_plans.routes.ts` - Added edit route
- `frontend/src/app/features/operation_plans/components/list/operation_plans-list.component.html` - Added edit button in table
- `frontend/src/app/features/operation_plans/components/list/operation_plans-list.component.ts` - Added `editPlan` method
- `frontend/public/i18n/en.json` - Added edit-related translations
- `frontend/public/i18n/pt.json` - Added edit-related translations
- `frontend/public/i18n/es.json` - Added edit-related translations

#### Architecture

**ViewModel (`operation_plans-edit.view-model.ts`)**

Manages state using RxJS BehaviorSubjects:
- `currentPlan$` - Currently loaded operation plan
- `loading$` - Loading state for initial plan fetch
- `saving$` - Saving state during update operation
- `error$` - Error messages
- `validationWarnings$` - Client-side validation warnings
- `updateSuccess$` - Update success indicator

**Key Methods:**
- `loadOperationPlan(id: string)` - Fetches plan from backend with optimized loading indicators
- `validateUpdate(updateDTO)` - Client-side validation before submission:
  - Checks for empty operations
  - Detects time window overlaps within the plan
  - Identifies resource conflicts (same resource, overlapping times)
  - Identifies staff conflicts (same staff, overlapping times)
- `updateOperationPlan(id, updateDTO, changeReason)` - Submits update to backend

**Component (`operation_plans-edit.component.ts`)**

Uses Reactive Forms for structured data editing:
- **Form Structure:**
  - `day` FormGroup (day, month, year)
  - `docks` FormArray
  - `resources` FormArray
  - `staff` FormArray
  - `operations` FormArray (with nested time window controls)
  - `changeReason` FormControl (required, min length 10)

**Key Features:**
- **Dynamic Form Arrays:** Add/remove operations, resources, staff dynamically
- **Validation:** Enforces required fields and data constraints
- **Real-time Feedback:** Shows validation errors and warnings as user types
- **Undo Support:** Cancel button returns to list without saving
- **Success Confirmation:** Shows notification and redirects to list after successful update

**Service (`operation_plans.service.ts`)**

Added method:
```typescript
updateOperationPlan(id: string, updateDTO: Partial<IOperationPlanDTO>, changeReason: string): Observable<IOperationPlanDTO>
```

Makes PUT request to `/oem-api/operationplans/update/:id` with credentials.

#### Features Implemented

1. **Plan Loading**
   - Fetches existing plan by ID from URL parameter
   - Displays loading indicator
   - Handles 401 (authentication) and 404 (not found) errors
   - Populates form with current plan data

2. **Editable Fields**
   - **Operation Date:** Day, month, year selectors
   - **Docks:** List of assigned docks (add/remove)
   - **Resources:** Resource assignments with dock and staff mapping
   - **Staff:** Staff assignments with dock and resource mapping
   - **Operations:** Detailed operation configuration:
     - IMO
     - Operation type (Loading/Unloading)
     - Dock assignment
     - Time window (start/end hour)
     - Resource assignment
     - Staff assignment

3. **Read-Only Information Display**
   - Plan ID
   - Original author
   - Algorithm used
   - Creation date
   - IMO (vessel identifier)

4. **Change Reason**
   - Required text field (minimum 10 characters)
   - Validates before submission
   - Logged in change history

5. **Validation**
   - **Client-side validation:**
     - Required fields enforcement
     - Date range validation (2024-2030)
     - Time window validation (0-23 hours)
     - Change reason minimum length
   - **Server-side validation:**
     - Conflict detection with other plans
     - Resource availability checks
     - Staff availability checks

6. **User Feedback**
   - Loading indicators during fetch and save
   - Real-time form validation feedback
   - Validation warnings for potential conflicts
   - Success/error notifications
   - Detailed error messages from backend

7. **Navigation**
   - Accessed via edit button in list view (route: `/operation-plans/edit/:id`)
   - Cancel button returns to list
   - Automatic redirect to list after successful update
   - Breadcrumb navigation

8. **Internationalization**
   - Full support for English, Portuguese, and Spanish
   - All form labels, buttons, and messages externalized

#### Route

The edit view is accessible at: `/operation-plans/edit/:id`

Added to the operation plans routes with role guard (LogisticsOperator, Admin).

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