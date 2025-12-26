# US 4.1.14

## 1. Context

As a **Port Operations Supervisor**, I need to manage a standardised catalogue of **Complementary Task Categories**. 
This catalogue allows the port to classify non-cargo-related activities—such as security inspections, hull maintenance, 
or waste removal—ensuring they are recorded consistently across all vessel visits.

Unlike cargo operations, which are the primary focus of the port, complementary tasks represent auxiliary activities 
that may run in parallel with or temporarily suspend cargo handling. By defining these categories, the system can better 
track operational efficiency and account for time spent on mandatory safety and maintenance procedures.

This user story belongs to **Sprint C** and is a core component of the **Operations & Execution Management (OEM)** 
module.

### 1.1 List of issues

Analysis: ✅ Done

Design: ✅ Done

Implement: 📝 To Do

Test: 📝 To Do

---

## 2. Requirements

**As** a Port Operations Supervisor,

**I want** to manage the catalogue of Complementary Task Categories,

**So that** non-cargo-related activities are consistently classified and can be properly recorded during vessel visits.

### Acceptance Criteria

* ***AC01*** – CRUD operations for Complementary Task Categories must be available via the REST API.
* ***AC02*** – The SPA must allow users to view, search, and manage these categories efficiently.
* ***AC03*** – Each category must include a unique code (e.g., CTC001), a name (e.g., Security Check, Hull Maintenance), 
and a brief description of the task type or context.
* ***AC04*** – Categories may optionally define a default duration or expected impact (e.g., typically 1h delay).
* ***AC05*** – Examples of possible categories:
  * Safety and Security: Onboard Security Check, Customs Inspection
  * Maintenance: Hull Repair, Equipment Calibration
  * Cleaning and Housekeeping: Deck Cleaning, Waste Removal

### Client Clarifications

> **[Topic: 4.1.14 – Complementary Task Categories](https://moodle.isep.ipp.pt/mod/forum/discuss.php?d=2567)**
> The client noted that while a hierarchical structure (similar to Incident Types) is not strictly necessary for 
> Complementary Task Categories, it would be desirable. For the current implementation, the team has decided to maintain
> a flat structure to focus on core catalogue functionality as permitted by the client.

> **[Topic: US 4.1.14 Update the complementary task category](https://www.google.com/search?q=https://moodle.isep.ipp.pt/mod/forum/discuss.php%3Fd%3D2262)**
> According to the client, all fields of a category—including the name, description, and default duration—might be 
> updated, with the sole exception of the unique alphanumeric code.

---

## 3. Analysis

This User Story focuses on the definition of the **ComplementaryTaskCategory** aggregate within the OEM module. The goal 
is to provide a robust classification system that distinguishes non-cargo tasks from both standard loading operations 
and unexpected incidents.

The `ComplementaryTaskCategory` aggregate acts as a descriptor for auxiliary port activities. It defines the "what" and 
"how long" for tasks that are not related to the cargo manifest but are essential for vessel compliance and port 
maintenance.

Primary elements of the **ComplementaryTaskCategory** aggregate:

* **TaskCategoryID**: The unique alphanumeric code (e.g., CTC001). This is the primary business identifier and is 
immutable once created.
* **TaskCategoryName**: A concise name for the activity, such as "Security Check" or "Hull Maintenance".
* **TaskCategoryDescription**: A brief description providing the context of the task or category.
* **TaskDuration**: A value object representing the default duration or expected operational impact (e.g., 1 hour).

The diagram visually represents these relationships and the internal composition of the aggregate, showing the 
encapsulation of the category attributes:

![Domain Model - Complementary Task Aggregate](../../global_artifacts/analysis/images/1.12_complementary_task.svg)

---

## 4. Design

### Level 1 – Process View

This functionality allows the **Port Operations Supervisor** to manage the standardized catalogue of complementary task 
categories. The process ensures that auxiliary activities are defined with consistent attributes—such as unique codes, 
names, and expected durations—to support accurate operational tracking.

The workflow begins when the supervisor requests to manage the category catalogue. The system provides the option to 
create a new category or update an existing one. Upon selection, the system displays a form where the supervisor 
specifies the unique alphanumeric code, name, description, and an optional default duration. After validation, the system 
persists the data to the **Operations & Execution Management (OEM)** module and provides a success confirmation.

![Level 1 US 4.1.14](images/level1_process_view_us4.1.14.svg)

### Level 2 – Process View

This view illustrates the interaction between the **Port Operations Supervisor**, the **Visualization (UI)**, and the 
**Information Management (OEM)** backend. The OEM module operates as a decentralized service responsible for the 
persistence and business logic of the task categories.

The process is split into retrieval and management phases. The UI first fetches the existing catalogue from the OEM 
module via REST API calls. When the supervisor submits a change, the UI forwards the data to the OEM backend, which 
enforces domain rules—such as the immutability of the unique code—before committing the record to the database.

![Level 2 US 4.1.14](images/level2_process_view_us4.1.14.svg)

### Level 3 – Process View Frontend

This process view details the interaction between the **Port Operations Supervisor** and the **Single Page Application 
(SPA)** to manage the **Complementary Task Categories**. The workflow ensures a clear separation between the UI 
presentation, state management, and the **Operations & Execution Management (OEM)** backend module.

#### Phase 1: Catalogue Retrieval and Data Binding

* **Initialization**: When the supervisor accesses the management section, the **View** triggers an initialization event 
(typically `ngOnInit`).
* **Data Request**: The **Component** delegates to the **ViewModel**, which calls the `getAll()` method in the **TaskCategoryService**.
* **Service Communication**: The service executes a `GET` request to the `/api/task-categories` endpoint of the OEM backend.
* **UI Update**: The returned list of categories is stored in the **ViewModel's** state. The **View** renders this list,
allowing the supervisor to browse existing categories such as "Safety and Security" or "Maintenance".

#### Phase 2: Category Persistence (Create or Update)

* **Submission**: The supervisor fills out the form with a unique alphanumeric code (max 10 characters), a name, and a 
description, then clicks "Save".
* **DTO Transformation**: The **ViewModel** uses a **Mapper** to convert the form input into an `IComplementaryTaskCategoryDTO`.
* **API Interaction**: The **Service** sends a `POST` request (for new categories) or a `PUT` request (for updates) to 
the backend.
* **Feedback**: Upon success (e.g., `201 Created`), the **ViewModel** updates the local catalogue state, and the 
**NotificationService** displays a success message to the user.

> **Note:** The concluding arrows refer to the `level3_process_view_us4.1.14_backend` diagram.

![Level 3 Frontend](images/level3_process_view_us4.1.14_frontend.svg)

### Level 3 – Process View Backend

The backend implementation for **US 4.1.14** provides the RESTful infrastructure to manage the master data for 
complementary tasks. It ensures that all categories are stored with a **Unique Code** that serves as the primary 
business identifier.

* **Retrieval**: The `TaskCategoryController` handles `GET` requests, fetching all records from the **Repository** to 
populate the supervisor's view.
* **Persistence**: For `POST` or `PUT` requests, the `TaskCategoryService` coordinates the domain logic. It validates 
that the alphanumeric code is unique before delegating to the **Repository** for database storage.
* **Integrity**: While the name and description can be modified to refine classification, the **Unique Code** remains 
immutable once persisted to maintain referential integrity with recorded tasks.

![Level 3 Backend](images/level3_process_view_us4.1.14_backend.svg)

### Level 4 – Process View Frontend

This level provides a detailed, implementation-oriented view of the frontend flow for managing **Complementary Task 
Categories**. It illustrates how the Angular SPA orchestrates the lifecycle of master data—from route authorization and 
initial data retrieval to the persistence of new or updated categories in the **Operations & Execution Management 
(OEM)** module.

The frontend architecture for this user story is designed for administrative efficiency and data integrity:

* **Authorization & Routing**: The `RoleGuard` ensures that only users with the **Port Operations Supervisor** role can 
access the management interface.
* **Reactive State Management**: The `TaskCategoryViewModel` uses RxJS observables to maintain a real-time list of 
categories, ensuring the UI remains synchronised with the backend.
* **Data Transformation**: The `TaskCategoryMapper` acts as a pure functional layer that converts complex form states 
into standardized `IComplementaryTaskCategoryDTO` objects.
* **User Feedback**: The `NotificationService` provides localized, context-aware feedback (success/error) for every 
persistence attempt.

#### Detailed Flow

1. **Initialisation**: When the supervisor navigates to the management route, the system validates their credentials. 
Upon success, the **ViewModel** triggers a fetch of all existing categories to populate the management table.
2. **Management**: The supervisor can then input new category details (Code, Name, Description, and Optional Duration).
3. **Persistence**: When saving, the system distinguishes between a `POST` (new entry) and a `PUT` (update). As per 
client clarifications, the **Unique Code** is treated as an immutable identifier during updates.

![Level 4 Frontend](images/level4_process_view_us4.1.14_frontend.svg)

### Level 4 – Process View Backend

This level provides a detailed, implementation-oriented view of the backend persistence flow for **Complementary Task 
Categories**. It demonstrates how data flows through the **Operations & Execution Management (OEM)** backend layers—from 
the API entry point through security middleware, controller, service, mapper, domain entities, and repository—to ensure 
that all master data is validated and stored correctly.

The backend implementation follows a strictly decoupled layered architecture:

* **Backend API**: The entry point that handles HTTP routing.
* **Middleware (isAuth / authorize)**: Security layer that validates the user's session and verifies the **Port 
Operations Supervisor** role before allowing modifications to the master catalogue.
* **Controller**: The `TaskCategoryController` coordinates the HTTP request/response cycle.
* **Service**: The `TaskCategoryService` orchestrates the domain logic, ensuring that categories are unique and well-defined.
* **Mapper**: The `TaskCategoryMap` serves as an anti-corruption layer, isolating the domain from persistence schemas 
and external DTOs.
* **Domain Entity**: The `ComplementaryTaskCategory` entity enforces business rules, such as the 10-character limit for 
the unique code.
* **Repository**: The `TaskCategoryRepo` handles the NoSQL persistence in **MongoDB**, performing atomic checks to 
prevent duplicate business identifiers.

#### Detailed Flow

1. **Request & Authorization**: The backend receives a `POST /api/task-categories` request. The middleware verifies the 
supervisor's identity and permissions.
2. **Domain Mapping**: The service calls the mapper to convert the DTO into a domain entity. The entity's factory method 
validates that the **TaskCategoryID** (the unique code) is alphanumeric and within the 10-character limit.
3. **Persistence**: The repository queries the database to ensure no other category exists with the same unique code. If 
valid, the domain entity is mapped to a persistence document and saved to **MongoDB**.
4. **Confirmation**: The persisted data is mapped back to a DTO and returned to the frontend, confirming that the new 
category (e.g., "Customs Inspection") is now available for operational recording.

![Level 4 Backend](images/level4_process_view_us4.1.14_backend.svg)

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