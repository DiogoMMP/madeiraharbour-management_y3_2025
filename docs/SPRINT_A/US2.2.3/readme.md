# US 2.2.1

## 1. Context

The purpose of this task is to enable Port Authority Officers to register and update dock records, ensuring that the system accurately reflects the port’s docking capacity and infrastructure. This includes defining dock identifiers, locations, physical characteristics, and allowed vessel types. This task is part of Sprint A and is being implemented for the first time.

### 1.1 List of issues

Analysis: 🧪 Testing

Design: 🧪 Testing

Implement: 📝 To Do

Test: 📌 Backlog

## 2. Requirements

**As a** Port Authority Officer,

**I want** to register and update docks,

**So that** docking capacity is accurately reflected.

### Acceptance Criteria

* ***AC01***: Attributes: unique ID, name/number, location, physical characteristics (length, depth, draft).
* ***AC02***: Specify allowed vessel types.
* ***AC03***: Searchable/filterable by name, vessel type, and location.

### Dependencies

* ***US221 – Create and Update Vessel Types***: The dock registration depends on the vessel types defined in this user story, as each dock must specify which vessel types are allowed to berth there.

### Client Clarifications

> **[Topic: 2.2.3 - Register and update docks](https://moodle.isep.ipp.pt/mod/forum/discuss.php?d=1084)**
>
> According to the client, all dock attributes may be updated except for the identifier. Additionally, every dock update must be logged, recording who made the change and when, to comply with the system’s requirement that all user interactions be auditable and traceable.

> **[Topic: US 2.2.3](https://moodle.isep.ipp.pt/mod/forum/discuss.php?d=856)**
>
> According to the client, the field `location` should be treated as free text, rather than a structured or geographic coordinate-based attribute.

## 3. Analysis

In the scope of US 2.2.3, the focus is on the definition and maintenance of docks, ensuring that the system accurately represents the port’s berthing capacity and physical constraints. Each dock record captures essential structural information, which directly affects vessel assignment and scheduling operations in later stages of the system.

The `Dock` aggregate encapsulates all relevant information required to define a dock within the port. This aggregate represents a physical location where vessels can berth, and its characteristics determine which vessel types can operate there.

The `Dock` entity is composed of several value objects that describe its physical and operational properties:

* `DockId` and `DockName` uniquely identify the dock within the port.
* `Length`, `Depth`, and `MaxDraft` describe the dock’s physical dimensions, which constrain the types of vessels it can accommodate.
* `Location` captures the dock’s position within the port area, supporting spatial referencing and proximity-based operations.
* `DockDistance` represents the relative distance to other port facilities (e.g., storage areas), allowing for later optimization of logistics and planning.

Additionally, each dock maintains associations with one or more VesselType entities, defining which types of vessels are allowed to berth at that location. This relation ensures consistency between the port’s infrastructure and the operational characteristics of each vessel type.

The following domain model represents the entities and value objects involved in the dock definition and their relationships with other aggregates:

![Domain Model - Dock Aggregate](../../global_artifacts/analysis/images/1.4_dock.svg)

## 4. Design

### Level 1 – Process View

This functionality enables the Port Authority Officer to create and update docks within the system, ensuring that the port’s docking capacity and related attributes are accurately maintained.

The process starts when the Port Authority Officer initiates a request to create or update a dock. The system responds by displaying a dock creation/update form, prompting the officer to provide essential details such as the dock identifier, name/number, length, depth, maximum draft, location within the port, and the vessel types allowed to berth there.

Once the officer fills out and submits the form, the system validates the input, verifying completeness and the uniqueness of the dock identifier. If the validation is successful, the system records the dock information and returns a confirmation message to the officer.

This process ensures that all dock data is current and consistent, supporting subsequent planning, allocation, and operational decisions for vessel berthing at the port.

![Level 1 - Process View US2.2.3](images/level1_process_view_us2.2.3.svg)

### Level 2 - Process View

This detailed process view breaks down the creation and updating of docks into interactions between the Port Authority Officer, the system’s UI, and the backend services, providing a clearer picture of the internal flow.

The process begins when the Port Authority Officer requests to create or update a dock through the system interface. The Visualization (UI) component responds by presenting a dock creation/update form to the officer, capturing all necessary information such as the dock identifier, name, length, depth, maximum draft, location, and allowed vessel types.

After the officer fills out and submits the form, the UI sends the dock data to the Backend component. The backend validates the input, checking that all required fields are complete and that the dock identifier is unique. Upon successful validation, the backend stores or updates the dock information in the database.

Once the data is successfully recorded, the backend sends a confirmation message back to the UI, which in turn informs the Port Authority Officer that the dock creation or update has been completed successfully.

This level of process detail ensures a clear understanding of the interactions and responsibilities of each system component, supporting reliable and consistent dock management operations.

![Level 2 - Process View US2.2.3](images/level2_process_view_us2.2.3.svg)

### Level 3 - Process View

This level provides a granular view of the internal system interactions when a Port Authority Officer creates or updates a dock, detailing how the request travels through the system components to ensure proper data persistence and confirmation.

1. The process begins when the Port Authority Officer initiates a request to create or update a dock via the Visualization (UI).

2. The UI presents a dock creation/update form to the officer, capturing all necessary information such as the dock identifier, name, length, depth, maximum draft, location, and allowed vessel types.

3. After submitting the form, the UI sends a Post/Put request containing the dock data to the `DockController`, which is responsible for routing the request to the appropriate backend service.

4. The `DockController` forwards the request to the DockService, which handles the business logic for dock creation and updates.

5. The DockService communicates with the `DockRepository`, sending the data to be persisted or updated in the `Database`.

6. The `Database` stores or updates the dock record and returns a confirmation or the resulting dock data back to the repository.

7. The `DockRepository` returns the result to the service, which then passes it back to the controller.

8. The `DockController` sends the confirmation back to the UI.

9. Finally, the UI informs the Port Authority Officer that the dock has been successfully created or updated.

This level emphasizes the detailed flow of data and responsibilities between routing, service, repository, and persistence components, ensuring that dock management operations are consistent, reliable, and traceable within the system.

![Level 3 - Process View US2.2.3](images/level3_process_view_us2.2.3.svg)

## 5. Implementation

*In this section the team should present, if necessary, some evidencies that the implementation is according to the design. It should also describe and explain other important artifacts necessary to fully understand the implementation like, for instance, configuration files.*

*It is also a best practice to include a listing (with a brief summary) of the major commits regarding this requirement.*

## 6. Integration/Demonstration

*In this section the team should describe the efforts realized in order to integrate this functionality with the other parts/components of the system*

*It is also important to explain any scripts or instructions required to execute an demonstrate this functionality*

## 7. Observations

*This section should be used to include any content that does not fit any of the previous sections.*

*The team should present here, for instance, a critical prespective on the developed work including the analysis of alternative solutioons or related works*

*The team should include in this section statements/references regarding third party works that were used in the development this work.*