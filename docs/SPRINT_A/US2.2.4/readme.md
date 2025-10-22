# US2.2.4 - Manage Storage Areas

## 1. Context

A Port Authority Officer needs to manage storage areas within the port. This includes registering new storage areas, updating their information, and ensuring that (un)loading and storage operations are assigned to the correct locations.

## 2. Requirements

**As** a Port Authority Officer,

**I want** to register and update storage areas,

**So that** (un)loading and storage operations are assigned to correct locations. 

### Acceptance Criteria

- **AC01**: Each storage area must have a unique identifier, type (e.g., yard, warehouse), and location within the port.
- **AC02**: Storage areas must specify maximum capacity (in TEUs) and current occupancy.
- **AC03**: By default, a storage area serves the entire port (i.e., all docks). However, some storage areas (namely yards) may be constrained to serve only a few docks, usually the closest ones.
- **AC04**: Complementary information, such as the distance between docks and storage areas, must be manually recorded to support future logistics planning and optimization.
- **AC05**: Updates to storage areas must not allow the current occupancy to exceed maximum capacity.

### Dependencies

This requirement doesn't have any dependencies.

### Client Clarifications

[Yard and Warehouse container storage layout](https://moodle.isep.ipp.pt/mod/forum/discuss.php?d=711)

> Yes, the layout may be relevant. 
> However, you may assume a basic layout defined of a number of rows, bays and tiers. All rows have the same bays and tiers.

[US 2.2.4 - Register storage area](https://moodle.isep.ipp.pt/mod/forum/discuss.php?d=695)

If the storage area serves all docks, you need to know those distances.

## 3. Analysis

![Domain Model Storage Area](../../global_artifacts/analysis/images/1.5_storage_area.svg "Domain Model - Storage Area")

As we can see in the diagram above, the `StorageArea` entity has several attributes that are essential for managing storage areas effectively, that were derived from the acceptance criteria.

The `StorageArea` aggregate encapsulates all the relevant information required to define a storage area within the port system. For this user story, the focus is on the value objects associated with `StorageArea`, including `StorageId`, `StorageType`, `Location`, `Capacity`, `Occupancy`, `Rows`, `Bays` and `Tiers`. These value objects ensure that each storage area carries a complete and consistent set of operational data, reflecting real-world constraints.

It also has a relationship with `Container` entity, a storage area can have multiple containers stored in it. This relationship is (0..n), as a storage area can have zero or more containers stored in it.

The `Dock` entity is also related to the `StorageArea` entity, a storage area can serve multiple docks. This relationship is (n..n), so it was created the associative entity `DockDistance` to store the distance between each dock and storage area.

## 4. Design

In this section we present the design decisions made to implement the requirements specified in section 2.

A combination of two architectural representation models will be adopted: C4 and 4+1. And in this us we will present only the Process View from the 4+1 model.

All views are presented using the C4 model notation and on the context of the user story.

So in this section we will present the following views:

![Level 1](../../SPRINT_A/US2.2.4/images/level1_process_view.svg "Level 1 - System Context Diagram")

In the Level 1 diagram we can see the system context diagram, where the main system is represented as a single box, and the external actors that interact with it are represented as stick figures. In this case, the Port Authority Officer is the only external actor that interacts with the system.

![Level 2](../../SPRINT_A/US2.2.4/images/level2_process_view.svg "Level 2 - Container Diagram")

In the Level 2 diagram we can see the container diagram, where the main system is represented now by the internal containers that make him up. In this case, we have two main containers: the Visualisation (UI) and the Backend.

![Level 3](../../SPRINT_A/US2.2.4/images/level3_process_view_Backend.svg "Level 3 - Component Diagram")

In the Level 3 diagram we can see the component diagram of the Backend container, where we can see the main components that make up the Backend, as well as the Api that receives the requests from the Visualisation (UI) container. The main components that are involved in this user story are the Backend Api, the controller, the service, and the repository and the database.

![Level 4](../../SPRINT_A/US2.2.4/images/level4_process_view_Backend.svg "Level 4 - Implementation Diagram")

In the Level 4 diagram we can see the implementation diagram of the Backend container, where we can see the main classes that make up the components involved in this user story. The main classes that are involved in this user story are the the StorageArea controller class, the StorageArea service class, the StorageArea repository class, the StorageArea class, the StorageArea Dto class, the StorageArea Data Model class and the database class.

---

## 5. Implementation

The implementation of the **StorageArea** feature followed closely the previously defined architectural design and interaction model between layers. The sequence diagram presented above illustrates how the system handles the creation and update of storage areas, ensuring a clean separation of concerns between the different layers.

The implementation was validated through **integration and unit tests**, ensuring that each component functions correctly and that their interactions meet design expectations.

**Major commits related to this requirement include:**

1. 
---

## 6. Integration/Demonstration

The **StorageArea** feature was integrated within the **Backend API** layer, allowing seamless interaction between the application’s front-end and the persistence layer. Integration focused on ensuring smooth communication through RESTful endpoints (eg,`/StorageArea`, `/StorageArea/{id}`), consistent response formats, and proper handling of validation errors.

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