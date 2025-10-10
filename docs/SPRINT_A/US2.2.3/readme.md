# US 2.2.1

## 1. Context

The purpose of this task is to enable Port Authority Officers to register and update dock records, ensuring that the system accurately reflects the port’s docking capacity and infrastructure. This includes defining dock identifiers, locations, physical characteristics, and allowed vessel types. This task is part of Sprint A and is being implemented for the first time.

### 1.1 List of issues

Analysis: 🧪 Testing

Design: 🚧 Doing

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

This functionality allows the **Port Authority Officer** to create and update vessel types, ensuring consistent classification and the definition of operational constraints.

The process begins when the **Port Authority Officer** requests the system to create a new `vesselType`, providing the required attributes: `name`, `description`, `capacity`, and constraints (`rows`, `bays`, and `tiers`). The system validates the input data, and if valid, registers the new vessel type in the database and returns a success confirmation to the user.

Similarly, the Officer can request to update an existing vessel type by specifying its unique ID and providing the updated information. The system verifies the existence of the record and applies the requested modifications, returning a confirmation message once the update is completed.

This process ensures that all vessel type data remains consistent and that future operations (such as vessel registration and visit notifications) can safely reference this standardized information.

![Level 1 - Process View US2.2.1](images/level1_process_view_us2.2.1.svg)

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