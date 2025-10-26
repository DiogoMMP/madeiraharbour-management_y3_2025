# US 2.2.12

## 1. Context

The purpose of this user story is to enable **Logistics Operators** to register and manage **physical resources** such as cranes, trucks, and other port equipment.  
This functionality ensures that all resources are properly cataloged, classified, and available for use in **planning and scheduling operations**. It also guarantees that the operational capabilities and limitations of each resource are accurately reflected in the system.

This user story belongs to **Sprint A** and establishes the foundation for future resource allocation and intelligent scheduling algorithms.

### 1.1 List of issues

| Activity | Status |
|-----------|---------|
| Analysis | ✅ Done |
| Design | ✅ Done |
| Implement | ✅ Done |
| Test | ✅ Done |

---

## 2. Requirements

**As** a Logistics Operator,  
**I want** to register and manage physical resources (create, update, deactivate),  
**So that** they can be accurately considered during planning and scheduling operations.

### Acceptance Criteria

- ***AC01***: Resources include cranes (fixed and mobile), trucks, and other equipment directly involved in vessel and yard operations.  
- ***AC02***: Each resource must have a **unique alphanumeric code** and a **description**.  
- ***AC03***: Each resource must store its **operational capacity**, which varies according to its type, and its **assigned area** (e.g., Dock A, Yard B).  
- ***AC04***: Each resource must include:
  - Current **availability status** (active, inactive, under maintenance).  
  - **Setup time** (in minutes), if relevant, before starting operations.  
  - **Qualification requirements**, ensuring only properly certified staff can be scheduled with the resource.  
- ***AC05***: Deactivation/reactivation must not delete resource data but preserve it for audit and historical planning purposes.  
- ***AC06***: Resources must be **searchable and filterable** by code, description, kind of resource, and status.

### Dependencies

Depends on:  
- **US 2.2.13 – Manage Operating Staff**, to ensure that qualification requirements can be matched between resources and staff during scheduling.  

---

## 3. Analysis

![Domain Model Task](../../global_artifacts/analysis/images/1.3_physical_resource.svg "Domain Model - Task")

The **management of physical resources** is a core component of port operations. This user story defines the system’s ability to record, maintain, and monitor the availability and attributes of key equipment used in daily operations, such as **STS cranes**, **yard cranes**, and **trucks**.

Each resource type has specific characteristics:
- **Fixed Cranes (STS Cranes)** – Permanently installed at docks, with capacity measured in containers/hour.  
- **Mobile Cranes (Yard Cranes)** – Operate within container yards, moving containers between stacks.  
- **Trucks / Terminal Tractors** – Transport containers between docks, yards, and warehouses.  

These resources are shared across multiple operations, making their accurate tracking essential for efficient scheduling and conflict avoidance.

A **Resource Aggregate** will be responsible for encapsulating all relevant details, such as identity, type, operational window, and qualification requirements.  
This ensures consistency and prevents errors during the planning of vessel operations.

---

## 4. Design

# 4. Design

### Level 1 – Process View

This functionality enables the **Logistics Operator** to register, update, and deactivate **physical resources** such as cranes, trucks, or other operational equipment.  
The purpose is to ensure that all physical resources are properly catalogued and available for scheduling and planning activities across port operations.

The process starts when the Logistics Operator initiates a request to create or update a physical resource.  
The system displays a **resource management form**, prompting the operator to provide details such as the resource code, description, type, capacity, operational status, assigned area, setup time, and qualification requirements.

After the operator completes and submits the form, the system validates the information, ensuring the **resource code is unique**, all mandatory fields are complete, and referenced data (e.g., qualification types) is valid.  
If validation succeeds, the system stores or updates the resource record in the database and returns a confirmation message.

This process guarantees that all port resources are consistently defined and traceable, improving planning reliability and operational efficiency.

![Level 1](../../SPRINT_A/US2.2.12/images/level1_process_view_us2.2.12.svg "Level 1 - System Context Diagram")

---

### Level 2 – Process View

This level expands on the previous overview by detailing how the **Logistics Operator**, the **Visualization (UI)**, and the **Backend System** interact.

1. The Logistics Operator requests to create or update a physical resource through the UI.
2. The UI presents the resource form, allowing entry of attributes such as code, description, type, capacity, setup time, qualification requirements, and status.
3. Once the operator submits the form, the UI sends the data to the backend via a **POST/PUT /api/resources** request.
4. The backend validates the data and either creates a new record or updates an existing one.
5. The backend responds with confirmation and the resulting resource data, which the UI displays to the user.

This interaction ensures that the management of physical resources is straightforward and that all data changes flow reliably between UI and backend services.

![Level 2](../../SPRINT_A/US2.2.12/images/level2_process_view_us2.2.12.svg "Level 2 - Container Diagram")

---

### Level 3 – Process View

This level illustrates how the **backend components** collaborate internally to handle creation, update, or retrieval requests for physical resources.

1. The **Backend API** receives a POST/PUT/GET request from the frontend or another system.
2. The request is routed to the **PhysicalResourceController**, which determines the correct service operation.
3. The controller calls the **PhysicalResourceService**, passing along the incoming data (DTO).
4. The service performs validation (e.g., unique code check, valid status transitions) and delegates persistence to the **PhysicalResourceRepository**.
5. The repository interacts with the **Database** to insert, update, or query the resource records.
6. The database returns confirmation or requested data to the repository.
7. The repository maps the result to domain objects and returns it to the service.
8. The service composes the final response DTO and sends it to the controller.
9. The controller returns the response to the API layer, completing the operation.

This architecture ensures a clean separation of responsibilities, supporting maintainability and testability of resource-management operations.

![Level 3](../../SPRINT_A/US2.2.12/images/level3_process_view_us2.2.12.svg "Level 3 - Component Diagram")

---

### Level 4 – Process View

This level dives into the **internal logic and data transformations** that occur when creating or updating a physical resource, showing how data travels through the backend and how different object representations interact.

1. The external client sends a **POST** (create) or **PUT** (update) request with a `PhysicalResourceDTO` to the **Backend API**.
2. The **PhysicalResourceController** receives the request and forwards it to the `PhysicalResourceService`.
3. The **Service** validates the incoming DTO (checking for duplicate codes, required fields, or invalid status values).
4. The service queries the **PhysicalResourceRepository** to determine if the resource already exists.
5. The repository queries the **Database**, returning an existing record or null.
6. The service converts the `PhysicalResourceDTO` to a domain entity (`PhysicalResource`) using mapping methods.
7. Depending on the operation:
    - **Create:** The repository maps the domain entity to a `PhysicalResourceDataModel` and performs an **INSERT**.
    - **Update:** The repository retrieves the existing record, updates its fields from the domain entity, and performs an **UPDATE**.
8. The repository maps the persisted data back into a domain entity (`ToDomain()`).
9. The service converts the domain entity into a DTO (`ToDTO()`) for the response.
10. The service returns the result and a success flag to the controller.
11. The controller sends a structured HTTP response (e.g., `Response(true, physicalResourceDTO, Errors)`) through the Backend API.

This process ensures that data integrity, validation, and persistence are consistently enforced throughout the physical-resource management cycle, maintaining a clean flow between DTOs, domain entities, data models, and persistence layers.

![Level 4](../../SPRINT_A/US2.2.12/images/level4_process_view_us2.2.12.svg "Level 4 - Implementation Diagram")


---

## 5. Implementation

Implementation should include:
- `PhysicalResource` entity with value objects such as `ResourceCode`, `Capacity`, and `SetupTime`.  
- Repository and service layers enforcing business rules (e.g., no duplicate codes, valid status transitions).  
- DTOs and REST controllers exposing the required API endpoints.  
- Unit tests for CRUD operations and filtering capabilities.

**Example commits:**
- Added `PhysicalResource` domain entity and repository.  
- Implemented CRUD endpoints for resources.  
- Added search and filter functionality.  
- Added logical deactivation logic and audit logging.

---

## 6. Integration/Demonstration

**Integration points:**
- With **Operating Staff Management (US 2.2.13)** to ensure qualification alignment.  
- With **Scheduling Algorithms** to use resource capacity and availability data.  
- With **Operational Areas** to map each resource to a valid dock or yard.

**Demonstration steps:**
1. Log in as a Logistics Operator.  
2. Create a new resource (e.g., Truck #T012).  
3. Assign it to Yard B and define its capacity.  
4. Deactivate it for maintenance, then reactivate it.  
5. Search resources filtered by type or status.  

---

## 7. Observations

This user story establishes a **foundation for intelligent scheduling** by ensuring all resources are properly registered and available in the system.  
Data integrity and traceability are guaranteed through **logical deactivation** and **audit trails**, preventing data loss.  

**Possible extensions:**
- Support for **maintenance history tracking**.  
- Visualization of resources on a **3D map** of the port.  
- Integration with **IoT sensors** for automatic status updates (e.g., in use, idle, or maintenance).  
