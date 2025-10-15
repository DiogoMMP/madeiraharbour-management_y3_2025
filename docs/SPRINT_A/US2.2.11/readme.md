# US2.2.11 - Manage Staff Members

## 1. Context

A logistics Operator needs to manage staff members who are responsible for various tasks within the port. This includes registering new staff members, updating their information, deactivating/reactivating them as needed, and ensuring that their qualifications and availability are accurately reflected in the system.

## 2. Requirements

**As** a Logistics Operator,

**I want** to register and manage staff members,

**So that** staff availability and qualifications are accurately reflected. 

### Acceptance Criteria

- **AC01**: Each staff member must have a unique mecanographic number (ID), short name, contact
details (email, phone), qualifications, operational window, and current status (e.g., available,
unavailable).
- **AC02**: Deactivation/reactivation must not delete staff data but preserve it for audit and historical
planning purposes.
- **AC03**: Staff members must be searchable and filterable by id, name, status, and qualifications.

### Dependencies

There is a dependency on **US2.2.13 - Manage Qualifications**, because qualifications need to exist before they can be assigned to staff members.

### Client Clarifications

[US 2.2.13. Register and manage qualifications](https://moodle.isep.ipp.pt/mod/forum/discuss.php?d=729)

> 1. A staff member might have no qualifications at all.
> 2. A staff member might have several qualifications.

[US2.2.11 - Register a staff member](https://moodle.isep.ipp.pt/mod/forum/discuss.php?d=728)

> The mecanographic number cannot be modified. Everything else might be modified.
> When registering a staff member, (s)he must be, by default, available.
> Mandatory information comprehends, the mecanographic number , short name, contacts and status.


## 3. Analysis

![Domain Model Task](../../global_artifacts/analysis/images/1.2_staff.svg "Domain Model - Task")

As we can see in the diagram above, the `Staff` entity has several attributes that are essential for managing staff members effectively, that were derived from the acceptance criteria. 

The `Staff` aggregate encapsulates all the relevant information required to define a staff member within the port system. For this user story, the focus is on the value objects associated with `Staff`, including `Name`, `Email`, `PhoneNumber`, `OperationalWindow`, `StaffMemberId`, and `StaffMemberStatus`. These value objects ensure that each staff member carries a complete and consistent set of operational data, reflecting real-world constraints.

It also has a relationship with the `Qualification` entity, a staff member has a list of qualifications that are necessary for performing specific tasks within the port. Obviously the qualification can exist without being assigned to a staff member, but it has to exist before it can be assigned to a staff member, which is why there is a dependency on **US2.2.13 - Manage Qualifications**. Although staff members can exist without any qualification assigned, as stated in the client clarifications, qualifications still need to exist as a choice of creation to the user.

The `PhysicalResource` entity is also related to the `Staff` entity, as a staff member can be assigned to a physical resource for operational tasks. This relationship is (0..1), as a staff member can be or not assigned to a physical resource. That is why there is no dependency on **US2.2.12 - Manage Physical Resources**, as a staff member can exist without being assigned to a physical resource.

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