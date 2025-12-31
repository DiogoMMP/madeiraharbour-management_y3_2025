# US 4.1.3

## 1. Context

As a Logistics Operator, I need to search and list Operation Plans for a given day or period, so that I can quickly 
review all scheduled activities within that timeframe.

The system must allow the operator to monitor the port's planning by providing a structured view of all existing 
Operation Plans. This functionality acts as a management dashboard where the operator can filter results by specific 
dates or vessel identifiers, ensuring that the operational schedule is clear and accessible.

The Single Page Application (SPA) must present these plans in a tabular format, displaying key information such as the 
vessel involved, the assigned dock, the planned time window, and the resources allocated. Furthermore, the interface 
must support sorting to allow for efficient analysis based on time or vessel priority.

This user story belongs to Sprint C and is a direct consumer of the data persisted in the Operations & Execution 
Management (OEM) module via US 4.1.2.

### 1.1 List of issues

Analysis: ✅ Done

Design: ✅ Done

Implement: 🚧 Doing

Test: 🚧 Doing

---

## 2. Requirements

**As** a Logistics Operator,

**I want** to search and list Operation Plans for a given day or period,

**So that** I can quickly review all scheduled activities within that timeframe.

### Acceptance Criteria

* ***AC01*** – The REST API must support querying Operation Plans by date range and/or vessel identifier.
* ***AC02*** – The SPA must provide a searchable and filterable table showing plan summaries (e.g., vessel, dock, 
start/end time, assigned resources).
* ***AC03*** – Results must be sortable (e.g., by start time, vessel name, or expected delay).
* ***AC04*** – Data displayed must only include saved Operation Plans.

### Dependencies

#### Sprint A (Foundation data)

* **US 2.2.2 – Register and update vessels** — provides the vessel identifiers used as search filters.
* **US 2.2.3 – Register and update docks** — provides the dock information displayed in the plan summaries.
* **US 2.2.12 – Manage Physical Resources** — provides the resource descriptions (cranes, etc.) shown in the table.

#### Sprint B (Authentication & Authorization)

* **US 3.2.1 – Authenticate using IAM provider** — provides the identity of the operator performing the search.
* **US 3.2.4 – Restrict access based on role** — ensures only Logistics Operators and relevant authorities can access 
the planning lists.

#### Sprint C (Planning Infrastructure)

* **US 4.1.1 – OEM Module** — provides the independent back-end service and database that stores the plans.
* **US 4.1.2 – Store Operation Plans** — the primary data source; plans must be created and persisted before they can 
be listed.

---

## 3. Analysis

This User Story focuses on the retrieval and presentation of the `OperationPlan` aggregate data stored in the OEM module. 
The goal is to provide a read-only, filtered view of the execution documents.

The `OperationPlan` aggregate serves as the root for these queries. To satisfy the requirements, the system must perform 
efficient lookups based on the following attributes:

* **Target Date / Period**: The plans are indexed by the date of the Vessel Visit. The system must handle both single-day 
queries and date-range queries.
* **Vessel Identifier (IMO)**: A primary filtering criterion to track all plans associated with a specific ship.
* **Resources and Staff**: The list must aggregate the assigned `PhysicalResource` and `Staff` identifiers to show who 
and what is assigned to each VVN.

Relevant logic for the search:

* **Pagination and Sorting**: Given that a port may have numerous plans over a month, the API should ideally support 
pagination. Sorting is mandatory for start times and vessel names to aid operational flow analysis.
* **DTO Projection**: To maintain performance, the list view should use a "Summary DTO" that only contains the essential 
fields required for the table (AC02), rather than loading the full operation sequence unless requested.

The relationship between `OperationPlan` and its components remains consistent with the domain model established in 
US 4.1.2, focusing here on the `GET` access patterns.

The diagram visually represents these relationships and should be used as the technical reference for implementation:

![Domain Model - Vessel Visit Execution Aggregate](../../global_artifacts/analysis/images/1.11_vessel_visit_execution.svg)

---

## 4. Design

### Level 1 – Process View

This functionality enables the Logistics Operator to retrieve and review previously persisted Operation Plans. The 
process is designed to be flexible, allowing the user to narrow down the search based on temporal or vessel-specific 
criteria.

The workflow begins when the Logistics Operator accesses the Operation Plans section of the system. The system presents 
a search interface where the operator can define a date range, a specific day, or a vessel identifier (IMO).

Once the search is initiated, the system queries the Operations & Execution Management (OEM) module and returns a list 
of matching records in a tabular format. To facilitate operational analysis, the operator can then reorder these 
results using the sorting capabilities of the interface, such as sorting by expected start time or vessel name.

![Level 1 - Process View US4.1.3](images/level1_process_view_us4.1.3.svg)

### Level 2 – Process View

This detailed process view illustrates the interaction between the **Logistics Operator**, the **Visualization (UI)** 
component, and the **Information Management (OEM)** backend module. Unlike the generation workflow, this search 
functionality interacts exclusively with the **OEM module**, as it retrieves plans that have already been persisted.

The workflow is focused on data retrieval: the UI captures the search parameters (such as a date range or vessel IMO) 
and communicates with the OEM module's REST API. The OEM module queries its persistent storage and returns the matching 
operation plans, which are then rendered in the SPA table. This separation ensures that the system provides a 
high-performance listing service without needing to re-invoke complex scheduling algorithms.

![Level 2 – Process View US 4.1.3](images/level2_process_view_us4.1.3.svg)

### Level 3 – Process View Frontend

This level provides a detailed, implementation-oriented view of the frontend logic for searching and listing Operation 
Plans within the **Operations & Execution Management (OEM)** module. Unlike the generation flow, this process focuses 
on data retrieval using specific search criteria such as date ranges or vessel identifiers.

The frontend architecture maintains a clear separation of concerns, where the **ViewModel** manages the reactive state 
of the list, and the **Service** abstracts the asynchronous `GET` requests to the backend API.

#### Workflow Description

1. **Initialisation**: The **Logistics Operator** enters search criteria (e.g., a specific date or vessel IMO) into the 
search form.
2. **Query Execution**: The **View** triggers a search event in the **Component**, which delegates the call to the 
**ViewModel**.
3. **Data Retrieval**: The **ViewModel** invokes the `getOperationPlans` method in the **OperationPlansService**. This 
service performs a `GET` request to the backend with the specified query parameters.
4. **State Update**: Once the backend returns the list of **Operation Plan DTOs**, the **ViewModel** updates its 
internal `operationPlans$` observable.
5. **Reactive Rendering**: Angular's data binding automatically refreshes the **View**, displaying the populated table 
to the operator.
6. **Sorting**: If the operator clicks on a table header, the **ViewModel** reorders the current state, and the UI 
reflects the new order immediately without a new network request.

![Level 3 – Process View Frontend US 4.1.3](images/level3_process_view_us4.1.3_frontend.svg)

### Level 3 – Process View Backend

This level provides a detailed, implementation-oriented view of how the **Operations & Execution Management (OEM)** 
backend handles the search and retrieval of operation plans. The backend implements specific routes to allow the 
**Logistics Operator** to filter data by date ranges, specific vessels, or a combination of both.

The workflow follows a retrieval pattern where the **Controller** routes the request to specialized **Service** and 
**Repository** methods based on the endpoint accessed. The results are retrieved from the database as persistence 
documents, reconstructed into domain entities, and finally converted into DTOs for the API response.

#### Detailed Flow Description

1. **Request Routing**: The **Backend API** receives a `GET` request through one of three specialized endpoints: 
`/byDate`, `/byVessel`, or `/byDateAndVessel`.
2. **Controller Delegation**: The **OperationPlanController** identifies the route and invokes the corresponding method 
in the **OperationPlanService**: `getOperationPlansByDate`, `getOperationPlansByVessel`, or `getOperationPlansByDateAndVessel`.
3. **Service Orchestration**: The Service layer executes the business logic for the search by calling the specific 
repository method required: `findByDate`, `findByVesselId`, or `findByDateAndVesselId`.
4. **Database Query**: The **OperationPlanRepo** queries the **Database** (MongoDB) using the filters provided (e.g., 
`startDate`, `endDate`, or `vesselImo`).
5. **Data Reconstruction**: The Database returns the persistence documents, which the Repository converts into a list 
of domain entities.
6. **DTO Mapping**: The Service iterates through the list of entities, calling the **OperationPlanMap** (`toDTO`) for 
each one to ensure the response follows the `IOperationPlanDTO` contract.
7. **Final Response**: The Service returns a `Result.ok(IOperationPlanDTO[])` to the Controller, which responds with a 
`200 OK` status to the **Backend API** for delivery to the frontend.

![Level 3 – Process View Backend US 4.1.3](images/level3_process_view_us4.1.3_backend.svg)

### Level 4 – Process View Frontend

This level provides a detailed, implementation-oriented view of the frontend flow for **searching and listing Operation 
Plans**. It demonstrates how the Angular SPA orchestrates the search criteria input, asynchronous API communication with 
the OEM module, and the reactive rendering of results within a sortable table.

The frontend architecture for this User Story is structured around the following components:

* **Routes**: Maps the URL (e.g., `/operation-plans/list`) to the listing component.
* **RoleGuard**: Verifies the user holds the **LogisticsOperator** or **PortAuthorityOfficer** role before allowing access.
* **OperationPlansListComponent**: The presentation controller that handles UI events.
* **OperationPlansListViewModel**: Manages the state of the search results using RxJS observables (e.g., `operationPlans$`).
* **OperationPlansService**: The data access layer that executes `GET` requests to the OEM backend endpoints 
(e.g., `/byDate`, `/byVessel`).
* **NotificationService**: Provides feedback during data fetching or in case of errors.
* **TranslationService**: Ensures all table headers and messages are displayed in the user's preferred language
(English or Portuguese).

#### Detailed Flow Description

**1. Initialisation**

* The **Logistics Operator** navigates to the Operation Plans list view.
* The **RoleGuard** validates the user's permissions.
* The **Component** triggers the **ViewModel** to load initial translations and prepare empty state observables.
* The **View** renders the search filters (Date Range, Vessel IMO).

**2. Search Execution**

* The user enters search criteria and clicks "Search".
* The **ViewModel** invokes the **Service**, which performs a `GET` request to the specific backend endpoint 
corresponding to the provided filters (e.g., `/api/operationplans/byDateAndVessel`).
* The **Backend API** returns a collection of **IOperationPlanDTOs**.
* The **Service** maps these to an observable stream, and the **ViewModel** updates the `operationPlans$` state.
* The **View** uses an `async` pipe to automatically render the new data in the table.

**3. Sorting and Interaction**

* When the operator clicks a table header (e.g., "Start Time"), the **View** emits a sort event.
* The **ViewModel** reorders the existing list in memory, providing instantaneous feedback without a new network request.
* The **NotificationService** displays an informational message if no plans are found for the selected criteria.

### Level 4 – Process View Backend

This level provides a detailed, implementation-oriented view of the backend retrieval flow for **Operation Plans**, 
specifically focusing on the temporal query pattern. It demonstrates how the system handles filtered requests through 
specific endpoints, applying security middleware and delegating the query logic to the repository layer to fetch data 
from **MongoDB**.

The backend architecture ensures that search operations are decoupled from business logic and follow **Domain-Driven 
Design (DDD)** principles:

* **Backend API**: The entry point for the **OEM module** that routes requests to specific search endpoints.
* **Middleware (isAuth / authorize)**: Validates the user's identity and ensures they have the **Logistics Operator** 
or **Port Authority** role before granting access to planning data.
* **OperationPlanController**: Identifies the specific query pattern (by date) and invokes the corresponding service 
method.
* **OperationPlanService**: Coordinates the retrieval process and ensures that the returned domain entities are correctly 
mapped to DTOs for the response.
* **OperationPlanRepo**: Executes optimised queries against the database using the provided filters, such as the 
`startDate` and `endDate` range.

#### Detailed Flow Description

1. **Request and Authorisation**: The **Backend API** receives a `GET` request to the `/byDate` endpoint. The 
**Middleware** validates the JWT token and the user's authorisation role.
2. **Specialised Routing**: The **OperationPlanController** receives the request and calls the `getOperationPlansByDate` 
method in the service.
3. **Repository Query**: The **OperationPlanService** calls the `findByDate` method in the **Repository**.
4. **Database Execution**: The Repository queries the **Database (MongoDB)** for all plans where the day falls within 
the requested range (`$gte` start and `$lte` end).
5. **Data Mapping**:
   * The Database returns a collection of persistence documents.
   * The **Mapper** transforms these documents back into **OperationPlan** domain entities.
   * The Service iterates through the entities, using the Mapper to convert each one into an **IOperationPlanDTO**.
6. **Response Delivery**: The Controller wraps the list in a `Result.ok()` and returns a `200 OK` status with the data 
to the frontend.

![Level 4 – Process View Backend US 4.1.3](images/level4_process_view_us4.1.3_backend.svg)

---

## 5. Implementation

### 5.1 Backend Implementation

The backend implementation follows the design specified in the sequence diagrams. The following endpoints were implemented in the **Operations & Execution Management (OEM)** module:

#### REST API Endpoints

1. **GET /api/operationplans** - Returns all stored operation plans
2. **GET /api/operationplans/date-range?startDate=YYYY-MM-DD&endDate=YYYY-MM-DD** - Returns plans within a date range
3. **GET /api/operationplans/vvn/:imo** - Returns plans for a specific vessel IMO
4. **GET /api/operationplans/vvn/:imo/date-range?startDate=YYYY-MM-DD&endDate=YYYY-MM-DD** - Returns plans for a specific vessel within a date range
5. **GET /api/operationplans/:id** - Returns a specific operation plan by ID

All endpoints require authentication and authorization (LogisticsOperator or Admin role).

#### Service Layer

The `OperationPlanService` implements the following methods:
- `getOperationPlansByDateRange(startDate, endDate?)` - Queries plans by date range
- `getOperationPlansByVvnImo(imo)` - Queries plans by vessel IMO
- `getOperationPlansByDateAndVvnImo(imo, startDate, endDate?)` - Combined query
- `getAllOperationPlans()` - Returns all plans

#### Repository Layer

The `OperationPlanRepo` provides specialized query methods:
- `findByDate(startDate, endDate?)` - MongoDB query with date range filters
- `findByVesselId(imo)` - MongoDB query by vessel IMO
- `findByDateAndVesselId(imo, startDate, endDate?)` - Combined MongoDB query

### 5.2 Frontend Implementation

The frontend implementation follows the MVVM (Model-View-ViewModel) pattern and includes the following components:

#### Files Created/Modified

**New Files:**
- `frontend/src/app/features/operation_plans/components/list/operation_plans-list.component.ts`
- `frontend/src/app/features/operation_plans/components/list/operation_plans-list.component.html`
- `frontend/src/app/features/operation_plans/components/list/operation_plans-list.component.css`
- `frontend/src/app/features/operation_plans/components/list/operation_plans-list.view-model.ts`
- `frontend/src/app/features/operation_plans/components/list/operation_plans-list.view-model.spec.ts`
- `frontend/src/app/features/operation_plans/components/list/operation_plans-list.component.spec.ts`

**Modified Files:**
- `frontend/src/app/features/operation_plans/services/operation_plans.service.ts` - Added search methods
- `frontend/src/app/features/operation_plans/operation_plans.routes.ts` - Added list route
- `frontend/src/app/features/operation_plans/components/generate/generate-menu/operation_plans-generate-menu.component.ts` - Added list menu item
- `frontend/public/i18n/en.json` - Added translations
- `frontend/public/i18n/pt.json` - Added translations

#### Architecture

**ViewModel (`operation_plans-list.view-model.ts`)**
- Manages state using RxJS BehaviorSubjects:
  - `searchStartDate$`, `searchEndDate$`, `searchVesselImo$` - Search criteria
  - `operationPlans$`, `filteredPlans$` - Results
  - `loading$`, `error$`, `hasSearched$` - UI state
  - `sortField$`, `sortDirection$` - Sorting state
- Implements search logic with support for:
  - Date range only
  - Vessel IMO only
  - Combined date range + vessel IMO
  - All plans (no filters)
- Implements client-side sorting by:
  - Vessel IMO
  - Date
  - Start time
  - End time
  - Dock
  - Algorithm
  - Author
- Provides helper methods for data formatting and summarization

**Component (`operation_plans-list.component.ts`)**
- Uses reactive forms for search filters
- Delegates business logic to ViewModel
- Implements CSV export functionality
- Handles UI interactions (search, sort, clear)

**Service (`operation_plans.service.ts`)**
- Added methods to call backend endpoints:
  - `getAllOperationPlans()`
  - `getOperationPlansByDateRange(startDate, endDate?)`
  - `getOperationPlansByVesselImo(imo)`
  - `getOperationPlansByVesselImoAndDateRange(imo, startDate, endDate?)`
  - `getOperationPlanById(id)`

#### Features Implemented

1. **Search Filters**
   - Start date (required for date-based searches)
   - End date (optional - if omitted, searches single day)
   - Vessel IMO (optional - 7-digit validation)
   - All filters optional - if all empty, returns all plans

2. **Results Table**
   - Displays plan summaries with key information:
     - Plan ID
     - Vessel IMO
     - Date
     - Start time (earliest operation)
     - End time (latest operation)
     - Assigned docks
     - Assigned resources (cranes)
     - Assigned staff
     - Algorithm used
     - Author
   - Responsive design with horizontal scroll on small screens

3. **Sorting**
   - Click column headers to sort
   - Toggle between ascending/descending
   - Visual indicators (▲/▼)
   - Supports sorting by multiple fields

4. **Export**
   - CSV export functionality
   - Includes all displayed columns
   - Downloads with timestamp in filename

5. **User Feedback**
   - Loading indicators during API calls
   - Success/error notifications
   - Empty state messages
   - Result count badge

6. **Internationalization**
   - Full support for English and Portuguese
   - All UI text externalized to translation files

#### Route

The list view is accessible at: `/operation-plans/list`

Added to the operation plans menu with translation key: `MENU.OPERATION_PLAN_LIST`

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