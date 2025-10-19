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

In this section we present the design decisions made to implement the requirements specified in section 2.

A combination of two architectural representation models will be adopted: C4 and 4+1. And in this us we will present only the Process View from the 4+1 model.

All views are presented using the C4 model notation and on the context of the user story.

So in this section we will present the following views:

![Level 1](../../SPRINT_A/US2.2.13/images/level1_process_view.svg "Level 1 - System Context Diagram")

In the Level 1 diagram we can see the system context diagram, where the main system is represented as a single box, and the external actors that interact with it are represented as stick figures. In this case, the Logistics Operator is the only external actor that interacts with the system.

![Level 2](../../SPRINT_A/US2.2.13/images/level2_process_view.svg "Level 2 - Container Diagram")

In the Level 2 diagram we can see the container diagram, where the main system is represented now by the internal containers that make him up. In this case, we have two main containers: the Visualisation (UI) and the Backend.

![Level 3](../../SPRINT_A/US2.2.13/images/level3_process_view_Backend.svg "Level 3 - Component Diagram")

In the Level 3 diagram we can see the component diagram of the Backend container, where we can see the main components that make up the Backend, as well as the Api that receives the requests from the Visualisation (UI) container. The main components that are involved in this user story are the Backend Api, the controller, the service, and the repository and the database.

![Level 4](../../SPRINT_A/US2.2.13/images/level4_process_view_Backend.svg "Level 4 - Implementation Diagram")

In the Level 4 diagram we can see the implementation diagram of the Backend container, where we can see the main classes that make up the components involved in this user story. The main classes that are involved in this user story are the the Qualification controller class, the Qualification service class, the Qualification repository class, the Qualification class, the Qualification Dto class, the Qualification Data Model class and the database class.

Here’s a well-structured draft filling out sections **5–7** based on the commits, PlantUML diagram, and context you provided:

---

## 5. Implementation

The implementation of the **Qualification** feature followed closely the previously defined architectural design and interaction model between layers. The sequence diagram presented above illustrates how the system handles the creation and update of qualifications, ensuring a clean separation of concerns between the different layers.

The implementation was validated through **integration and unit tests**, ensuring that each component functions correctly and that their interactions meet design expectations.

**Major commits related to this requirement include:**

1. **[#81 Added the Integration tests](https://github.com/Departamento-de-Engenharia-Informatica/LEI-SEM5-PI-2025-26-3DI-01/commit/9a8c42c3eacf05c5486e590d472b98f249b4423a):**
   Implemented integration tests covering the qualification creation and update flows, verifying correct API and database interactions.
2. **[#81 test: Added the tests for Qualification, QualificationId and QualificationName](https://github.com/Departamento-de-Engenharia-Informatica/LEI-SEM5-PI-2025-26-3DI-01/commit/1c1d3b2338350751cbce5101eb7e4dfdc6b04efc):**
   Introduced unit tests for the Qualification domain classes to ensure data integrity and validation rules.
3. **[#16 #18 fix: Fixed the designs for US 2.2.11 and 2.2.13](https://github.com/Departamento-de-Engenharia-Informatica/LEI-SEM5-PI-2025-26-3DI-01/commit/2afd71c4796d8298dd4655ed61441546bfda32f0):**
   Adjusted the design structure to better align with the project’s architectural standards and naming conventions.
4. **[#18 fix: Fixed multiple errors and database connection](https://github.com/Departamento-de-Engenharia-Informatica/LEI-SEM5-PI-2025-26-3DI-01/commit/70ae0165123fcc836237bec4f475e15ed0967069):**
   Corrected several API and database connectivity issues, ensuring the system behaves consistently across all endpoints.

---

## 6. Integration/Demonstration

The **Qualification** feature was integrated within the **Backend API** layer, allowing seamless interaction between the application’s front-end and the persistence layer. Integration focused on ensuring smooth communication through RESTful endpoints (eg,`/qualification`, `/qualification/{id}`), consistent response formats, and proper handling of validation errors.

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

