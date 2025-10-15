# US2.2.13 - Manage Qualifications

## 1. Context

A logistics Operator needs to manage staff members who are responsible for various tasks within the port. This includes registering new staff members, updating their information, deactivating/reactivating them as needed, and ensuring that their qualifications and availability are accurately reflected in the system.

## 2. Requirements

**As** a Logistics Operator,

**I want** to register and manage qualifications,

**So that** staff/resources are consistently linked to required skills.

### Acceptance Criteria

- **AC01**: Each qualification has a unique code and a descriptive name (e.g., "STS Crane Operator,"
"Truck Driver").
- **AC02**: Qualifications must be searchable and filterable by code or name.
- **AC03**: A qualification must exist before it can be assigned to staff members or resources.

### Client Clarifications

[US 2.2.13. Register and manage qualifications](https://moodle.isep.ipp.pt/mod/forum/discuss.php?d=729)

> 1. A staff member might have no qualifications at all.
> 2. A staff member might have several qualifications.
> 3. A physical resource may require no qualifications to be operated.

[US 2.2.13 - Register Qualification](https://moodle.isep.ipp.pt/mod/forum/discuss.php?d=740)

> Both are updatable.
> However, you need to ensure that:
> 1. The code remains unique;
> 2. Existing relationships of either resources and/or of staff to qualifications must remain valid.

[US 2.2.13](https://moodle.isep.ipp.pt/mod/forum/discuss.php?d=912)

> Let's keep it simple:
> - Code: alphanumeric, with a maximum length of 15;
> - Description: free text with at least two words and a maximum length of 150.

## 3. Analysis

![Domain Model Task](../../global_artifacts/analysis/images/1.2_staff.svg "Domain Model - Task")

![Domain Model Physical Resource](../../global_artifacts/analysis/images/1.3_physical_resource.svg "Domain Model - Physical Resource")

As we can see in both diagrams above, the `Qualification` entity has two attributes that are essential for managing operations effectively, that were derived from the acceptance criteria.

The `Qualification` aggregate encapsulates all the relevant information required to define a operation within the port system. For this user story, the focus is on the value objects associated with `Qualification`, including `QualificationName`, and `QualificationId`. These value objects ensure that each operation carries a complete and consistent set of operational data, reflecting real-world constraints.

It also has a relationship with the `Staff` entity, a staff member has a list of qualifications that are necessary for performing specific tasks within the port. Obviously the qualification can exist without being assigned to a staff member, but it has to exist before it can be assigned to a staff member, which is why **US2.2.11 - Manage Staff Members** as a dependency on **US2.2.13 - Manage Qualifications**, because qualifications need to exist before they can be assigned to staff members.

The `PhysicalResource` entity is also related to the `Qualification` entity, a physical resource has a list of qualifications that are necessary for performing specific tasks within the port. Obviously the qualification can exist without being assigned to a physical resource, but a physical resource can be created without any qualification, that is why there is no dependency from **US2.2.12 - Manage Physical Resources** on **US2.2.13 - Manage Qualifications**, as a physical resource can exist without being assigned to a qualification.

## 4. Design

*In this section the team should present the design of the solution for the requirement. It should include, for instance, diagrams and descriptions of the main components and their interactions.*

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