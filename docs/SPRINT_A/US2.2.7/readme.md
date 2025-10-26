# US2.2.7 - Review Vessel Visit Notifications

## 1. Context

A Port Authority Officer needs to manage vessel visit notifications by approving or rejecting them. This ensures that docking schedules remain under port control and that all vessel visits are properly coordinated.

## 2. Requirements

**As** a Port Authority Officer,

**I want** to approve or reject pending vessel visit notifications,

**So that** docking schedules remain under port control.

### Acceptance Criteria

- **AC01**: Approval requires dock assignment.
- **AC02**: Rejection requires reason.
- **AC03**: Rejected notifications may be revised/resubmitted.
- **AC04**: All decisions logged with timestamp, officer ID, outcome.

### Dependencies

- **US2.2.6**: There needs to be a representative of the vessel visit notification to be able to make it.
- **US2.2.2**: There needs to be a vessel to be able to make a vessel visit notification.

## 3. Analysis

![US2.2.7](../../global_artifacts/analysis/images/1.9_vessel_visit_notification.svg "Domain Model - Vessel Visit Notification")

The diagram above describes the `VesselVisitNotification` aggregate and related aggregates that participate in the vessel visit notification workflow. From the acceptance criteria and the domain model we derive the main responsibilities and invariants for the aggregate.

The `VesselVisitNotification` aggregate encapsulates all information needed for a vessel to request a visit to the port and for the Port Authority Officer to make a decision. Key attributes and collaborators (derived from requirements) include:

- Core attributes/value objects:
  - `VesselVisitNotificationId` 
  - `VVNStatus` 
  - `Date` 
  - `Decisions` 
  - `Reason` 

- Aggregated entities and value-objects:
  - `CrewManifest` 
  - `CargoManifest` 
  - `PortAuthorityOfficer` 
  - `ShippingAgentRepresentative` 
  - `AssignedDock` 
  - `Vessel` 

    
## 4. Design

![Level 1](../../SPRINT_A/US2.2.7/images/level1_process_view.svg "Level 1 - System Context Diagram")

![Level 2](../../SPRINT_A/US2.2.7/images/level2_process_view.svg "Level 2 - Container Diagram")

![Level 3](../../SPRINT_A/US2.2.7/images/level3_process_view_Backend.svg "Level 3 - Component Diagram")

![Level 4](../../SPRINT_A/US2.2.7/images/level4_process_view_Backend.svg "Level 4 - Implementation Diagram")

## 5. Implementation

The implementation of the **VVM** feature followed closely the previously defined architectural design and interaction model between layers. The sequence diagram presented above illustrates how the system handles the creation and update of vvn, ensuring a clean separation of concerns between the different layers.

The implementation was validated through **integration and unit tests**, ensuring that each component functions correctly and that their interactions meet design expectations.
---

## 6. Integration/Demonstration

The **VVN** feature was integrated within the **Backend API** layer, allowing seamless interaction between the application’s front-end and the persistence layer. Integration focused on ensuring smooth communication through RESTful endpoints (eg,`/VVN`, `/VVN/{id}`), consistent response formats, and proper handling of validation errors.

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