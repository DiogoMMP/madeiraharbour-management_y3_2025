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

In this section we present the design decisions made to implement the requirements specified in section 2.

A combination of two architectural representation models will be adopted: C4 and 4+1. And in this us we will present only the Process View from the 4+1 model.

All views are presented using the C4 model notation and on the context of the user story.

So in this section we will present the following views:

![Level 1](../../SPRINT_A/US2.2.11/images/level1_process_view.svg "Level 1 - System Context Diagram")

In the Level 1 diagram we can see the system context diagram, where the main system is represented as a single box, and the external actors that interact with it are represented as stick figures. In this case, the Logistics Operator is the only external actor that interacts with the system.

![Level 2](../../SPRINT_A/US2.2.11/images/level2_process_view.svg "Level 2 - Container Diagram")

In the Level 2 diagram we can see the container diagram, where the main system is represented now by the internal containers that make him up. In this case, we have two main containers: the Visualisation (UI) and the Backend.

![Level 3](../../SPRINT_A/US2.2.11/images/level3_process_view_Backend.svg "Level 3 - Component Diagram")

In the Level 3 diagram we can see the component diagram of the Backend container, where we can see the main components that make up the Backend, as well as the Api that receives the requests from the Visualisation (UI) container. The main components that are involved in this user story are the Backend Api, the controller, the service, and the repository and the database.

![Level 4](../../SPRINT_A/US2.2.11/images/level4_process_view_Backend.svg "Level 4 - Implementation Diagram")

In the Level 4 diagram we can see the implementation diagram of the Backend container, where we can see the main classes that make up the components involved in this user story. The main classes that are involved in this user story are the the Staff and Qualification controller classes, service classes, repository classes, domain classes, the Dto classes, Data Model classes and also the database class.

---

## 5. Implementation

The implementation of the **Staff** feature followed closely the previously defined architectural design and interaction model between layers. The sequence diagram presented above illustrates how the system handles the creation and update of staff, ensuring a clean separation of concerns between the different layers.

The implementation was validated through **integration and unit tests**, ensuring that each component functions correctly and that their interactions meet design expectations.

**Major commits related to this requirement include:**

1.
---

## 6. Integration/Demonstration

The **Staff** feature was integrated within the **Backend API** layer, allowing seamless interaction between the application’s front-end and the persistence layer. Integration focused on ensuring smooth communication through RESTful endpoints (eg,`/Staff`, `/Staff/{id}`), consistent response formats, and proper handling of validation errors.

To demonstrate the feature:

1. **Environment Setup:**

    * Ensure the database service is running.
    * Verify configuration values.
    * Launch the backend using the following commands (in the api directory):

      ```bash
      dotnet clean
      dotnet build
      dotnet run --launch-profile https
      ```
2. **Unit Tests**

    * Navigate to the test project directory.
    * Run the unit tests to validate individual components:

      ```bash
      dotnet test
      ```

3. **Integration tests**

    * Go to the integration test project directory.
    * Run the integration tests to verify that the qualification data is correctly persisted and retrieved:

      ```bash
      dotnet test
      ```
---

## 7. Observations

During implementation and integration, several challenges were identified:

* **Database connectivity issues:** Initially, the backend was unable to correctly establish database connections. These were resolved by correcting configuration settings and the use of correct commands to start the database service.
* **API consistency:** Adjustments were made to ensure that endpoint structures and data formats conformed to REST standards and the overall system design.
* **Testing improvements:** The integration tests significantly improved confidence in the system’s stability and alignment with design requirements.

**Third-party tools and frameworks:**

* **Dotnet and docker:** For dependency injection, REST API structure, and database handling.
* **xunit** For unit and integration testing.
* **PostgreSQL:** For persistent storage.

Overall, the implemented solution aligns with the architectural design, supports modular scalability, and demonstrates full integration across all backend layers.

---