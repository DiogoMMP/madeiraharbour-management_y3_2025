# US 4.2.4

## 1. Context

The purpose of this task is to provide the **Logistics Operator** with an immediate, visual overview of the port's 
operational state by translating vessel status data into graphical cues within the 3D environment. This visual 
representation allows for rapid assessment of bottlenecks, delays, or ongoing activities without requiring manual data 
lookups.

The functionality relies on continuously fetching the current `operationalStatus` for each vessel present in the scene, 
primarily using **colour coding** and **tooltips** to convey meaning. This capability is essential for enhancing 
operational decision-making, fulfilling the project's goal of supporting intelligent port logistics.

### 1.1 List of issues

Analysis: ✅ Done

Design: ✅ Done

Implement: ✅ Done

Test: ✅ Done

---

## 2. Requirements

**As a** Logistics Operator,

**I want** to see the current operational status of vessels (e.g., waiting, loading, unloading) visually represented in 
the 3D environment,

**So that** I can quickly assess the port’s operational state.

### Acceptance Criteria

* Status changes must be reflected visually (e.g., **colour coding**, icons, or animation).
* A **tooltip** must clarify each visual indicator’s meaning.
* Data must be **periodically refreshed** from the back-end (e.g., via REST call or WebSocket).

### Dependencies

* **US 4.2.3** – Mechanism established to call the back-end's `OperationalStatusController` to retrieve the dynamic 
status data.
* **US 4.2.1** and **US 4.2.2** – Vessel models must be loadable and identifiable (i.e., object selection must be 
possible to trigger the tooltip).

---

## 3. Analysis

The implementation of this user story requires defining a standard visual language (colour map) for operational states 
and establishing an efficient mechanism for data synchronization with the back-end.

### 3.1 Visual Mapping Strategy

A definitive mapping between the vessel's `operationalStatus` (as retrieved from the mock API) and a visual property 
(e.g., colour) must be defined to ensure consistent interpretation across the system. The chosen colour scheme should 
align with standard visual metaphors (e.g., red for problems, green for active work).

The system must handle the following operational statuses, among others:

| Operational Status  | Meaning                              | Colour Cue        |
|:--------------------|:-------------------------------------|:------------------|
| `Unloading`         | Active work in progress              | **Yellow**        |
| `Loading`           | Active work in progress              | **Green**         |
| `Maintenance`       | Out of service / Restricted activity | **Red**           |

### 3.2 Data Refresh and Synchronization

Since the operational status is dynamic and must be **"periodically refreshed,"** the front-end cannot rely solely on 
the initial load.

1.  **Mechanism:** The most resource-efficient method is to implement a **polling loop** within the 3D scene component.
2.  **API Utilisation:** The polling mechanism will continuously call the established `/api/operationalstatus/{id}` 
endpoint (from US 4.2.3) for all active vessels displayed on the scene.
3.  **Data Filtering:** Although the status data is securely filtered by RBAC in the back-end (US 4.2.3), the front-end 
receives the status information and immediately applies the visual map, bypassing any heavy client-side processing.

### 3.3 Key Challenges

* **Performance Impact:** The refresh interval must be balanced to avoid performance degradation while keeping the 
visual data reasonably up-to-date (e.g., polling every 30 seconds to 1 minute).
* **Tooltip Integration:** The tooltip display must be handled by the 3D engine (e.g., Three.js HTML overlay) and must 
be linked to the latest fetched status data.

---

## 4. Design

### Process View

The functionality operates continuously via a polling mechanism managed by the front-end, triggered once the 3D scene 
is loaded.

1.  **Scene Load/Initialization:** Upon mounting, the `SceneComponent` retrieves the list of active vessels to 
monitor.
2.  **Polling Loop Initiation:** The component starts a timed loop that triggers the data fetch at set intervals 
(e.g., every 45 seconds).
3.  **API Call:** For each active vessel, a secure request is made to the **Back-end Controller** to fetch its latest 
`operationalStatus`.
4.  **Visual Mapping:** The front-end's rendering service receives the status (e.g., 'Loading') and applies the 
corresponding material colour (e.g., Green) to the vessel's 3D model.
5.  **Tooltip Data Update:** The data retrieved is also cached locally to power the on-hover tooltip, which clarifies 
the meaning of the colour or indicator.

### Visual Standard Design

The visual standard will ensure consistency:

| Status Value  | Colour Code             | Hex Value (Example)  | Tooltip Text (Appears on Hover)                |
|:--------------|:------------------------|:---------------------|:-----------------------------------------------|
| `Loading`     | Active Work             | **#28A745 (Green)**  | Vessel is currently loading cargo (Active).    |
| `Unloading`   | Active Work             | **#FFC107 (Yellow)** | Vessel is currently unloading cargo (Active).  |
| `Maintenance` | Restricted Access/Delay | **#DC3545 (Red)**    | Vessel is undergoing maintenance (Restricted). |

### Tooltip Implementation

The tooltip must display the plain language translation of the status (e.g., "Vessel is currently loading cargo") when 
the user hovers the mouse over the corresponding 3D vessel model. This is a vital acceptance criterion to ensure the 
clarity of the visual indicator.

---

## 5. Implementation

The implementation of the Operational Status Visualisation functionality (US 4.2.4) is primarily handled in the 
front-end's 3D module, leveraging dynamic status data fetched from the back-end's `OperationalStatusController` 
(US 4.2.3).

### 5.1. Visual Mapping and Polling Mechanism (`color-vessel-status.ts`)

The core logic for continuous monitoring and visual transformation is encapsulated in the `ColorVesselStatus` class:

1.  **Status-to-Colour Mapping:** A static `STATUS_MAP` is defined to establish a clear visual language, associating 
operational status tokens (e.g., `UNLOADING`, `LOADING`, `MAINTENANCE`) with a specific label and a corresponding hex 
colour value (e.g., Yellow for Unloading, Green for Loading, Red for Maintenance). This mapping fulfils the requirement 
for **colour coding** to reflect status changes.
2.  **Periodic Data Polling:** The class initiates a recurrent timer (`timer`) that triggers an asynchronous loop to 
fetch the latest status data from the `OperationalStatusService` at a configured interval (`intervalMs`). This mechanism 
ensures the visual representation is **periodically refreshed** against the back-end data.
3.  **Visual Application to Mesh:** Upon receiving new status data, the logic identifies the corresponding vessel's 3D 
object (`obj`). It then applies the visual change by traversing the object's meshes, **cloning the material** 
(`matClone`), and setting the material's `color` property (and `emissive` property) to the mapped colour. This ensures 
that only the visual properties of the specific vessel are updated, preserving the original model details.
4.  **Tooltip Data Integration:** The determined operational status is saved directly into the 3D object's `userData` 
property (e.g., `(obj as any).userData.operationalStatus`). This makes the current status easily accessible by the 
rendering engine or auxiliary components to provide a clear **tooltip** or visual indicator when the user hovers over 
the vessel, thereby clarifying the meaning of the colour cue.

### 5.2. Front-end Integration (`scene.component.ts`)

The `SceneComponent` handles the setup and lifecycle:

1.  **Initialisation:** The component instantiates the `ColorVesselStatus` class immediately after the port layout is 
successfully loaded, passing the root 3D group that contains all vessel objects.
2.  **Lifecycle Management:** This ensures the coloring and polling process begins as soon as the port scene is ready 
for operation.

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