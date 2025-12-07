# US 4.2.3

## 1. Context

The purpose of this task is to implement an **information overlay** that provides users with real-time, relevant details 
about the currently selected 3D element (e.g., a dock, a vessel, or a resource). This overlay 
must be toggled by pressing the **'i' key**.

The information displayed will be dynamically retrieved from a dedicated **mock operational data JSON file** stored on 
the back-end and exposed via a REST API. This approach simplifies integration by separating the 3D layout data from the 
operational status data, while still demonstrating the core requirements: **real-time status retrieval** and 
**Role-Based data filtering** based on the user's role.

### 1.1 List of issues

Analysis: ✅ Done

Design: ✅ Done

Implement: 📝 To Do

Test: 📝 To Do

---

## 2. Requirements

**As a** System User,

**I want** to toggle an information overlay showing updated information about the currently selected element whenever 
I press the "i" key,

**So that** I can quickly obtain relevant details about any element in the 3D scene.

### Acceptance Criteria

* The overlay must appear or disappear when pressing the **"i" key**.
* The displayed data must reflect the **latest known information** retrieved from the back-end.
* The displayed data **varies according to the system user role**:
    * **General data** such as the name and description of the selected element are always displayed.
    * **Restricted information** such as facility status, vessel ETA, ETD and ongoing operations is just displayed for 
  =9==+=Port Authorities or Logistic Operators users.
* The overlay must **not block camera interaction**.

### Dependencies

* **US 4.2.1** and **US 4.2.2** – Implementation of the object picking mechanism to select a 3D element.

---

## 3. Analysis

This user story requires two main architectural decisions: how to retrieve the operational status, and how to filter 
that status based on the user's authorization role.

### 3.1 Operational Status Retrieval Strategy

To fulfill the requirement of showing the **"latest known information"** via a REST API call, the team will implement a 
dedicated back-end endpoint that serves the operational status.

1.  **Mock Operational Status File:** A new JSON file (e.g., `operational_status_A1.json`) will be created in the 
back-end to hold mock data representing the current state of key port elements (Docks, Vessels, Resources).
2.  **Back-end API:** A controller (e.g., `/api/OperationalStatus/{elementId}`) will read this JSON file, locate the 
status of the requested element (`elementId`), and return it as the API response.
3.  **Simulation of Dynamics:** To simulate "latest known information," the team agrees to have 
**at least two distinct operational status files per layout** (`operational_status_A1.json`, `operational_status_A2.json`, 
`operational_status_B1.json`, `operational_status_B2.json`). The back-end API should allow switching between these 
files (e.g., via a configuration flag or URL parameter) to demonstrate the 3D module's ability to adapt to changing data states.

### 3.2 Role-Based Access Control (RBAC) Filtering

To ensure **security** and comply with the **least-privilege principle**, the filtering of restricted operational data 
must be enforced by the **Back-end API**. The logic for determining which fields a user can access must reside on the 
server, not the client.

The implementation will be adjusted as follows:

1.  **Back-end Responsibility (API Controller):** The dedicated *Back-end Controller* (responsible for serving the 
Operational Status Mock JSON) must first validate the user's authentication token and determine their **internal 
authorization role** (e.g., *Port Authority Officer*, *Logistics Operator*, *Shipping Agent Representative*).
2.  **Data Filtration Logic:** Before returning the data, the *Controller* will apply the RBAC rules by checking the 
determined role against the data sensitivity:
    * If the user is authorized** (e.g., *Port Authority Officer* or *Logistics Operator*): The API will return the 
    **complete payload**, including both the `generalData` and the `restrictedData` fields.
    * If the user is unauthorized** (e.g., *Shipping Agent Representative*): The API must **filter out** the sensitive 
    fields and return a payload containing **only** the `generalData`. Unauthorized requests must be logged.
3.  Front-end Simplification (`InfoOverlayComponent`):** The Front-end's main responsibility is to **safely render** the 
data it receives. Since the data is already filtered by the server, the `InfoOverlayComponent` will not need complex 
logic to conditionally hide restricted fields, making the client application more secure and simplifying development.

### 3.3 Key Challenges

* **Data Synchronization:** The element ID selected in the 3D Scene must correspond exactly to an ID within the 
Operational Status JSON file to ensure a successful data lookup.
* **Decoupling:** Ensuring the status file remains independent of the layout file.

---

## 4. Design

This functionality relies on three key data sources (Layout JSON, Operational Status JSON, User Role) to dynamically 
generate the overlay.

The process initiates with an **Input Listener** that captures the **'i' key press**.

1. The `SceneComponent` determines the `elementId` of the selected 3D object.
2. The `SceneComponent` calls the designated Back-end API (`/api/OperationalStatus/{elementId}`), passing the user's 
authentication token.
3. The **Back-end Controller** verifies the user's role and reads the Operational Status JSON (Mock).
4. **RBAC Filtering (Back-end)**: Based on the role, the Controller filters the JSON data, ensuring sensitive fields 
(e.g., ETA/ETD) are removed for unauthorized users.
5. The **Back-end** returns the **filtered JSON payload** to the front-end.
6. The `3d-data.service` receives and structures the filtered data.
7. The `InfoOverlayComponent` renders the received data directly, as it is guaranteed to be authorized for the current user.

---

## 5. Implementation

The core implementation for retrieving operational status data resides within the back-end 
**`OperationalStatusController`**, which acts as a dedicated API endpoint to serve mock data securely.

### Back-end Implementation (`OperationalStatusController.cs`)

The back-end service was implemented following architectural best practices to handle security and data processing 
before serving the content to the client:

1.  **Authorization Enforcement:** The controller is secured with the `[Authorize]` attribute, ensuring that 
**Role-Based Access Control (RBAC)** is strictly enforced at the API level. Only authenticated users with a registered 
internal role (Admin, Logistics Operator, Port Authority, or Shipping Agent Representative) can access the operational 
status data.
2.  **Data Source Management:** The controller is responsible for dynamically locating and reading the necessary 
**Operational Status JSON** file (e.g., `operational_status_A.json`) based on the request. It uses the injected server 
environment (`IHostEnvironment`) to search predefined data directories, guaranteeing that the file is found regardless 
of the deployment path.
3.  **Dynamic Date Translation:** To comply with the requirement of providing the "latest known information" with 
user-friendly formatting, the controller implements a recursive helper method (`ApplyRelativeDates`). This function 
iterates through the entire JSON document, looking for relative time notations (e.g., `"+2"`, `"-4.5"`). It dynamically 
calculates the absolute date and time by adding the specified value (interpreted as days or hours) to the current server 
time and formats the result into the standard `dd/MM/yyyy HH:mm` string format. This ensures that timestamps like 
`nextTaskAssignment` are contextually relevant when displayed.
4.  **API Endpoint (`GET api/operationalstatus/{layoutName}`):** This endpoint loads the requested operational status 
data, applies the dynamic date translation, and returns the result as an HTTP 200 OK response.
5.  **RBAC Hook (Architectural Compliance):** Although the provided code focuses on data retrieval and formatting, the 
design is structured to allow for immediate integration of the security filtering logic. The point where the JSON is 
loaded and parsed is the designated architectural location for inserting the RBAC functionality—checking the 
6. authenticated user's role and pruning the sensitive `restrictedData` fields—before the data is sent to the client.

### Front-end Implementation 

The front-end code (in the `SceneComponent` and `ThreeDataService`) must handle the following for this user story:

1.  **Input Listener:** Implement a global event listener to capture the 'i' key press.
2.  **Service Call:** Use the `ThreeDataService` to call the new `/api/operationalstatus/{id}` endpoint, providing the 
ID of the selected 3D element.
3.  **Secure Rendering:** The `InfoOverlayComponent` receives the data and trusts that, due to the back-end RBAC, it 
only receives authorized information. It displays the `generalData` and the `restrictedData` (if the section exists 
in the payload) without needing complex client-side role validation.

---

## 6. Observations

Implementation notes and sources used:

* Frameworks and libraries: Angular for SPA development, Angular Router for navigation, and Angular HttpClient for
  REST API communication.
* Architecture: Modular and feature-based structure following best practices for scalable Angular applications (modules,
  components, services, routing).
* Design & UI: Angular Material for a consistent and responsive user interface, adopting Material Design guidelines.
* Internationalization: ngx-translate for multilingual support (English, Portuguese and Spanish).
* Development setup: Node.js and npm for dependency management and build automation; project generated via Angular CLI.
* Coding standards: TypeScript strict mode enabled and ESLint adopted for code quality assurance.
* 3D rendering (Three.js in Angular): Three.js integrated via a dedicated rendering service/component; canvas managed
  in the component template; scene/camera/renderer initialized on component init and disposed on destroy. Use GLTFLoader
  imported models (glTF/GLB) and procedural geometries for simple assets.
* Data handling: Layout JSON validated on the client (e.g., with Zod/Ajv) and mapped to strict TypeScript interfaces.
  Prefer immutable parsing and defensive defaults for optional fields. Enable HTTP caching (ETag/Cache-Control) for
  layout files.
