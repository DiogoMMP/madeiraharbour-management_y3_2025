# US 4.1.12

## 1. Context

As a **Port Authority Officer**, I need to manage a standardised catalogue of **Incident Types**. This catalogue serves 
as the foundation for reporting operational disruptions within the port, ensuring that all events are classified 
consistently and hierarchically.

The system must allow for the creation of a taxonomy where incidents can be grouped (e.g., "Fog" as a subtype of 
"Environmental Conditions"). This distinction is crucial to separate actual operational failures or external 
disruptions from "Complementary Tasks" (managed in US 4.1.14), which are planned non-cargo activities.

Each incident type requires a unique alphanumeric code, a descriptive name, and a severity classification (Minor, 
Major, Critical) to assist in future risk assessment and operational impact analysis.

This user story is part of **Sprint C** and is integrated into the **Operations & Execution Management (OEM)** module. 

### 1.1 List of issues

Analysis: ✅ Done

Design: ✅ Done

Implement: 📝 To Do

Test: 📝 To Do

---

## 2. Requirements

**As** a Port Authority Officer,

**I want** to manage the catalogue of Incident Types,

**So that** the classification of operational disruptions remains standardised, hierarchical, and clearly distinct from 
complementary tasks.

### Acceptance Criteria

* ***AC01*** – **Hierarchical Structure:** The system must support a hierarchical organisation of incident types (e.g., 
"Fog" is a subtype of "Environmental Conditions"), allowing for grouping and filtering by parent type.
* ***AC02*** – **CRUD Operations:** Create, Read, Update, and Delete operations for Incident Types must be available 
via a REST API.
* ***AC03*** – **SPA Interface:** The Single Page Application must provide an intuitive interface for listing, 
filtering, and managing this hierarchy.
* ***AC04*** – **Attributes:** Each Incident Type must include:
  * A unique code (e.g., T-INC001).
  * A name (e.g., Equipment Failure).
  * A detailed description.
  * A severity classification (e.g., Minor, Major, Critical).
* ***AC05*** – **Standard Categories:** The system should accommodate types such as Environmental Conditions (Fog, 
Strong Winds), Operational Failures (Crane Malfunction), and Safety/Security Events.

### Dependencies

* **US 4.1.1 – OEM Module:** Provides the independent back-end service, REST API patterns, and database persistence 
(MongoDB) for the incident catalogue.

### Client Clarifications

> **[Topic: Incident types](https://moodle.isep.ipp.pt/mod/forum/discuss.php?d=2274)**
> 
> According to the client, the Port Authority Officer is permitted to update any field of an Incident Type after its
> creation, with the exception of the unique code.

> **[Topic: Incident and Incident Type](https://moodle.isep.ipp.pt/mod/forum/discuss.php?d=2287)**
> 
> The client clarifies that the severity classification defined in the Incident Type acts as a predefined value.
> However, the system must allow this severity to be adjusted in specific Incident Records (US 4.1.13) by the
> responsible user to reflect the real, contextualised impact of a particular occurrence.

> **[Topic: Tipos de Incidente](https://moodle.isep.ipp.pt/mod/forum/discuss.php?d=2388)**
> 
> The client confirms that specific events like "Fog" are indeed Incident Types. These specific types are typically
> recorded as subtypes of broader categories, such as "Environmental Conditions," as specified in the hierarchical
> requirement.

> **[Topic: Manage the catalog of Incident Types](https://moodle.isep.ipp.pt/mod/forum/discuss.php?d=2543)**
>
> According to the client, the depth of the hierarchy should not be limited by the system. Users should have the
> flexibility to define any number of nesting levels (e.g., 1, 2, 3, or more levels) based on their organisational needs.

---

## 3. Analysis

This User Story focuses on the structural definition and management of the **IncidentType** aggregate within the OEM 
module. The purpose of this section is to describe the internal composition of the aggregate and its hierarchical 
mechanics, which provide the Port Authority with a standardised framework for categorising disruptions.
The `IncidentType` aggregate serves as a domain template. It does not represent a specific event but rather the 
classification logic that governs how disruptions are reported and analysed.

Primary elements of the **IncidentType** aggregate:

* **IncidentTypeID**: A unique alphanumeric code that identifies the type (e.g., T-INC001).  Following client 
clarifications, this code is the only field that remains immutable once the type is created.
* **IncidentName**: A standardised name for the disruption, such as "Fog" or "Crane Malfunction".
* **IncidentTypeDescription**: A detailed text field providing the necessary context and definition for the specific 
disruption type.
* **SeverityLevel**: A value object representing the default severity (Minor, Major, or Critical). This value acts as 
a predefined baseline that can be contextually adjusted by operators when recording a specific incident instance.
* **ParentIncidentType**: A specialised value object used to construct the hierarchy. It stores two critical pieces of 
information: 
  * **ParentIncidentTypeID**: facilitating the recursive relationship.
  * **hierarchyLevel**: an integer representing the depth of the type within the tree, such as level 0 for root categories.  
This structure supports the requirement for unlimited nesting levels.

Relevant relationships (summary):

* **Recursive Hierarchy**: Each `IncidentType` can point to a parent, enabling the grouping of specific events (e.g., 
"Heavy Rain") under broader categories (e.g., "Environmental Conditions").
* **Operational Integration**: The `IncidentType` aggregate is linked to `OperationalPlan`s to help stakeholders 
understand which categories of issues typically impact specific vessel visit sequences.

The diagram visually represents these relationships and should be used as the technical reference for implementation:

![Domain Model - Incident Type Aggregate](../../global_artifacts/analysis/images/1.13_incident_type.svg)

---

## 4. Design

### Level 1 – Process View

This functionality allows the **Port Authority Officer** to maintain a standardised and hierarchical classification of 
disruptions within the port. The process ensures that all incident types are consistently recorded with their mandatory 
attributes—such as the unique code, name, and severity—while allowing for complex nesting to reflect the organisational 
needs of the port.

The workflow begins when the Port Authority Officer requests to manage the incident type catalogue through the system 
interface. The system responds by displaying the current hierarchy of types and providing the tools necessary for CRUD 
(Create, Read, Update, Delete) operations.

The officer then provides the data for a new type or modifies an existing one, specifying its name, description, default 
severity level, and its position within the hierarchy (by selecting a parent type, if applicable). The system validates 
the input—ensuring the unique code is valid and that hierarchy levels are correctly assigned—before persisting the 
information to the **Operations & Execution Management (OEM)** module. Finally, the system provides a confirmation to 
the officer that the catalogue has been successfully updated.

![Level 1 - Process View US4.1.12](images/level1_process_view_us4.1.12.svg)

### Level 2 – Process View

This detailed process view illustrates the interaction between the **Port Authority Officer**, the system's 
**Visualization (UI)** component, and the **Information Management (OEM)** backend module for managing the incident 
type catalogue.

The workflow focuses on the **Operations & Execution Management (OEM)** module, which serves as the independent service 
responsible for the persistence and validation of business concepts related to port disruptions. Unlike scheduling 
workflows, this process primarily involves the management of master data that will later be consumed by other functional 
areas. The separation of concerns ensures that the hierarchical logic and validation of unique codes are handled by the 
dedicated backend module while the UI manages the complex rendering of nested levels.

![Level 2 - Process View US4.1.12](images/level2_process_view_us4.1.12.svg)

### Level 3 – Process View Frontend

This process view details the interaction between the **Port Authority Officer** and the **Single Page Application 
(SPA)** to manage the hierarchical catalogue of incident types. The workflow is designed to provide a dynamic view of 
the existing taxonomy and an efficient way to persist modifications or new entries to the **Operations & Execution 
Management (OEM)** module.

#### Phase 1: Catalogue Retrieval and Hierarchy Loading

* **Initialisation**: When the officer accesses the Incident Type management section, the **View** triggers an 
initialisation event.
* **Data Fetching**: The **Component** requests the full catalogue from the **ViewModel**, which invokes the `getAll()` 
method in the **IncidentTypesService**.
* **API Call**: The service sends a `GET` request to the `/api/incident_types` endpoint of the OEM backend.
* **Rendering**: The returned list is processed by the **ViewModel** to establish the parent-child relationships based 
on the stored hierarchy levels. The **View** then renders the interactive tree or table reflecting the standardised 
classification.

#### Phase 2: Creation or Update of Incident Types

* **Data Entry**: The officer fills in the management form, specifying the name, description, severity (Minor, Major, 
Critical), and selecting a parent type if creating a subtype.
* **Transformation**: Upon submission, the **ViewModel** uses a **Mapper** to transform the form data into an 
`IIncidentTypeDTO`. This ensures the unique code and hierarchy level are correctly formatted before transmission.
* **Persistence**:
  * For new types, the **Service** sends a `POST` request to `/api/incident_types`.
  * For updates, a `PUT` request is sent (excluding the unique code, which is immutable).
* **Feedback**: Once the backend confirms the operation, the **ViewModel** updates the local state and the **View** 
displays a success notification.

> **Note:** The concluding arrows refer to the `level3_process_view_us4.1.12_backend` diagram.

![Level 3 - Frontend](images/level3_process_view_us4.1.12_frontend.svg)

### Level 3 – Process View Backend

This level provides a detailed, implementation-oriented view of how the **Operations & Execution Management (OEM)** 
backend handles both the retrieval and the creation of Incident Types. The backend architecture ensures that the 
hierarchical catalogue is served efficiently and that new entries are validated against business rules before 
persistence.

The backend implementation exposes two primary responsibilities via the `IncidentTypeController`:

1. **Retrieval (Get All)**: Fetches the entire collection of incident types to allow the frontend to reconstruct the 
hierarchical tree.
2. **Persistence (Create)**: Validates and stores a new incident type, ensuring unique code integrity and correct 
parent-child linkage.

#### Detailed Flow

**Phase 1 — Retrieval (Get All Incident Types)**

1. The **Backend API** receives a `GET /api/incident_types` request.
2. The **Controller** invokes `IncidentTypeService.getIncidentTypes()`.
3. The **Service** delegates to the **Repository**, which queries **MongoDB** using `find()`.
4. The **Repository** maps the persistence documents back to domain entities using the **Mapper**.
5. The **Service** converts the list of domain entities into a collection of `IIncidentTypeDTO` objects.
6. The **Controller** returns `200 OK` with the complete list.

**Phase 2 — Persistence (Create Incident Type)**

1. The **Backend API** receives a `POST /api/incidenttypes` request with the `IIncidentTypeDTO`.
2. The **Service** validates the existence of the **ParentID** (if provided) and calculates the **Hierarchy Level** 
(Level = Parent Level + 1).
3. The **Mapper** creates the domain entity, enforcing that the **Unique Code** remains immutable and the **Severity** 
matches allowed values (Minor, Major, Critical).
4. The **Repository** saves the document to the database.
5. The **Controller** responds with `201 Created` and the persisted DTO.

![Level 3 Backend](images/level3_process_view_us4.1.12_backend.svg)

### Level 4 – Process View Frontend

This level provides a detailed, implementation-oriented view of the frontend flow for managing the **Incident Type** 
catalogue. It illustrates how the Angular SPA orchestrates user interactions, data transformations, and API calls to 
maintain a standardised, hierarchical classification of operational disruptions.

The frontend architecture follows a strictly decoupled approach:

* **Routes & RoleGuard**: Ensure that only users with the **Port Authority Officer** role can access the management 
interface.
* **IncidentTypeManagementComponent**: Acts as the presentation controller, handling lifecycle events and user gestures.
* **IncidentTypeViewModel**: Manages the local state of the catalogue, including the logic for rendering nested 
hierarchical levels.
* **IncidentTypeService**: Encapsulates the communication with the **OEM backend module**.
* **NotificationService**: Provides immediate feedback to the officer regarding the success or failure of catalogue 
updates.

#### Detailed Flow

**1. Initialisation and Retrieval**

* The officer navigates to the Incident Type section; the **RoleGuard** validates the session and role.
* The **ViewModel** loads translation keys (e.g., severity levels: Minor, Major, Critical) to support multilingual 
operation.
* The system performs a `GET` request to retrieve the full catalogue. The **ViewModel** then organises the flat list 
into a tree structure based on the **ParentID** and **Hierarchy Level**.

**2. Creation and Update**

* The user provides the required attributes (Unique Code, Name, Description, Severity).
* For subtypes, the user selects a parent, and the **ViewModel** calculates the next depth level.
* The **Mapper** prepares the `IIncidentTypeDTO`, which is sent to the backend via `POST` (for new types) or `PUT` (
for updates).
* As per client clarifications, the system prevents modifications to the **Unique Code** during updates.

![Level 4 Frontend](images/level4_process_view_us4.1.12_frontend.svg)

### Level 4 – Process View Backend

This level details the domain-driven design (DDD) flow within the **OEM module**:

* **Request Validation**: The `IncidentTypeController` receives the DTO and invokes the `isAuth` and `authorize` 
middlewares to enforce security policies.
* **Hierarchy Logic**: The `IncidentTypeService` retrieves the parent entity (if any) to determine the depth of the 
new type. It enforces the rule that there is no limit to the nesting levels.
* **Domain Invariants**: The `IncidentType` entity factory validates that the **Unique Code** is alphanumeric and does 
not exceed 10 characters.
* **Atomic Persistence**: The `IncidentTypeRepo` interacts with MongoDB. It uses a `findOne` query to ensure no 
duplicate codes exist before executing the `insertOne` or `findOneAndUpdate` operation. The unique code is excluded 
from the update payload to maintain its immutability.

![Level 4 Backend](images/level4_process_view_us4.1.12_backend.svg)

---

## 5. Implementation

Todo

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