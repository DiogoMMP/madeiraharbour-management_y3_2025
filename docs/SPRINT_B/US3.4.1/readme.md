# US 3.4.1 

## 1. Context

A project manager needs to ensure that operational plans for port activities are generated efficiently and consistently. To achieve this, the back-end system must provide a dedicated module that encapsulates planning and scheduling algorithms, accessible via a REST-based API. This module will interact with existing services to gather necessary data and compute operational plans dynamically.

## 2. Requirements

**As a** Project Manager,

**I want** the team to develop a dedicated back-end module providing planning and scheduling algorithms via a REST-based API,

**So that** operational plans can be computed dynamically and consistently.

### Acceptance Criteria

* **AC01**: The module must expose its algorithms / functionalities through a REST-based API.
* **AC02**: The module must consume existing data from other back-end services via their exposed APIs (e.g., staff, resources).
* **AC03**: The module must not persist operational data — it only computes and returns scheduling results upon request.
* **AC04**: Input and output payloads must follow JSON format and use consistent identifiers with other modules (e.g., resource IDs).
* **AC05**: The module API must be properly documented (e.g. via OpenAPI/Swagger) and accessible.

### Dependencies

Dependencies on all the other uss in 3.4.x, as they need to be completed through adding the necessary endpoints to provide the required data for the planning and scheduling algorithms.

## 3. Analysis

The Docking Schedule Aggregate is responsible for managing the scheduling of vessel dockings at the port. It encapsulates the logic and data related to docking schedules, ensuring that vessels are assigned to docks in an efficient and conflict-free manner.

![Domain Model - Docking Schedule Aggregate](../../global_artifacts/analysis/images/1.11_docking_schedule.svg)

## 4. Design

### Level 1 – Process View

![Level 1 - Process View US2.2.1](images/level1_process_view_us2.2.1.svg)

### Level 2 – Process View

![Level 2 - Process View US2.2.1](images/level2_process_view_us2.2.1.svg)

### Level 3 – Process View

![Level 3 - Process View US2.2.1](images/level3_process_view_us2.2.1.svg)

### Level 4 – Process View

![Level 4 - Process View US2.2.1](images/level4_process_view_us2.2.1.svg)

## 5. Implementation



## 6. Integration / Demonstration



## 7. Observations

