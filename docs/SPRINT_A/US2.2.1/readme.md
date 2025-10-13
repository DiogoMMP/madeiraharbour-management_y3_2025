# US 2.2.1

## 1. Context

The purpose of this task is to enable Port Authority Officers to consistently classify vessels by defining vessel types with attributes such as name, description, capacity, and operational constraints. This ensures proper management and reference of vessels throughout the system. This task is part of Sprint A and is being implemented for the first time.

### 1.1 List of issues

Analysis: 🧪 Testing

Design: 🚧 Doing

Implement: 📝 To Do

Test: 📌 Backlog

## 2. Requirements

**As** a Port Authority Officer,

**I want** to create and update vessel types,

**So that** vessels can be classified consistently and operational constraints are defined.

### Acceptance Criteria

* ***AC01***: Vessel types must include attributes such as name, description, capacity, and operational constraints (e.g.: maximum number of rows, bays, and tiers).
* ***AC02***: Vessel types must be available for reference when registering vessel records.
* ***AC03***: Vessel types must be searchable and filterable by name and description.

### Dependencies

None.

## 3. Analysis

In the scope of US2.2.1, this functionality enables the creation and update of vessel types, ensuring that vessels can be consistently classified and their operational constraints properly defined. The validation process guarantees that all attributes comply with the system rules and that vessel types are ready for use when registering vessel records.

The `VesselType` aggregate encapsulates all the relevant information required to define a vessel type within the port system. For this user story, the focus is on the value objects associated with `VesselType`, including `Name`, `Description`, `Capacity`, `Rows`, `Bays`, `Tiers`, and `Size`. These value objects ensure that each vessel type carries a complete and consistent set of operational data, reflecting real-world constraints.

The following domain model represents all the relevant entities and value objects involved in vessel type definition and their association with vessels and docks:

![Domain Model - Vessel and VesselType Aggregate](../../global_artifacts/analysis/images/1.8_vessel.svg)

## 4. Design

### Level 1 – Process View

This functionality allows the Port Authority Officer to create or update vessel types, with the system providing a structured interface and ensuring data consistency.

The process begins when the Port Authority Officer initiates a request through the system interface. The UI responds by displaying the vessel type creation/update form, prompting the officer to provide all required attributes: name, description, capacity, and operational constraints (rows, bays, tiers).

After completing the form, the Officer submits it through the UI, which forwards the information to the system backend. The system validates the input, ensuring completeness and adherence to expected formats. If the data passes validation, the system records the new vessel type or applies the requested updates to the existing record in the database.

Once the operation is successfully completed, the system sends a confirmation back to the UI, which then informs the Port Authority Officer that the vessel type has been created or updated successfully.

This process ensures that vessel type information remains accurate and standardized, supporting subsequent operations such as vessel registration and visit notifications.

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