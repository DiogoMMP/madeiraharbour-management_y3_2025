# US 3.3.2

## 1. Context

The purpose of this task is to define and implement the mechanism that allows the 3D visualization module to retrieve 
the port layout structure (docks, container yards, and warehouses) from the back-end in JSON format.
This JSON file represents the physical arrangement of the port facilities and serves as the foundation for rendering 
the 3D environment on the client side.

According to client clarification, each team is responsible for creating its own port layouts. These layouts must 
follow a well-documented specification — a set of interpretation rules defined by the team so that the 3D module can 
render any layout consistently, regardless of size or configuration.

The JSON files will be stored within the back-end and exposed through a REST API endpoint. The front-end will request 
one of these layouts, parse its content, and use it to render the port in 3D.
At least two different layouts must be provided to demonstrate that the 3D module adapts correctly to various 
configurations.

This functionality ensures data modularity and separation of concerns: the layout is provided by the server, while the 
3D rendering logic remains fully client-side.

### 1.1 List of issues

Analysis: ✅ Done

Design: ✅ Done

Implement: 📝 To Do

Test: 📝 To Do

## 2. Requirements

**As a** System User,

**I want** the 3D visualization module to obtain the port layout from the back-end as JSON,

**So that** the visualization automatically adapts to the provided layout configuration.

### Acceptance Criteria

* The 3D module must retrieve the port layout from the backend as JSON-formatted content. 
Tip: the layout may use placeholders for positioning the port facilities as well as to map this information to the one 
retrieved from the existing REST APIs.
* Models representing docks, container yards and warehouses can either be procedurally created or imported.

### Dependencies

US 3.3.1 – Integration of the 3D visualization module into the SPA

### Client Clarifications

> **[Topic: US3.3.2](https://moodle.isep.ipp.pt/mod/forum/discuss.php?d=1688)**
>
> According to the client, each team is responsible for creating its own port layout(s).
> The layouts must follow a team-defined specification — that is, a set of interpretation rules that the 3D module can 
> use to render the layout consistently.
>
> The client also clarified that the purpose of retrieving the layout from the back-end as a JSON file is to demonstrate
> the adaptability of the 3D module to different configurations. Therefore, at least two distinct layouts should be 
> created — for example, one with three docks on the left side of the port and another with five docks distributed on 
> both sides, having different dimensions.
>
> Layouts should include additional port elements beyond the docks (such as yards or warehouses).
>
> The JSON files do not represent real port data but are instead mock data defined by each team to comply with the 
> visualization and adaptability requirements of the system.

## 3. Analysis

The purpose of this user story is to define a standardized method for delivering the port layout data from the back-end 
to the 3D front-end.
Instead of embedding layout data directly in the client application, the information is maintained as JSON files on the 
server, ensuring scalability and reusability.

The back-end must expose a REST endpoint such as:

```
GET /api/layouts/{layoutName}
```

When requested, the endpoint loads the corresponding layout file (e.g., `layoutA.json`, `layoutB.json`) and returns it 
as structured JSON data.
This mechanism allows the 3D front-end to visualize different port configurations without changing the code.

Each JSON layout must include information about docks, container yards, and warehouses, following the specification defined in the “Design” section below.

The front-end will then:

1. Call the REST API to fetch the layout JSON.
2. Parse the response.
3. Render the port elements according to coordinates and dimensions.

## 4. Design

### Process View

This functionality enables the 3D Visualization Module to obtain the port layout structure from the back-end, ensuring 
that the spatial configuration of the port (docks, container yards, and warehouses) is dynamically loaded and accurately 
represented in the 3D environment.

The process begins when the user accesses the 3D visualization page within the SPA. Upon initialization, the front-end 
module (`3DViewComponent`) triggers a request to the back-end API endpoint (`/api/layouts/{layoutName}`) to obtain the 
corresponding layout file.

The back-end receives the request, locates the layout JSON file stored in the `public/layouts` directory, and loads its 
content. Once the file is successfully read, the server returns the JSON data to the front-end as an HTTP response.

After receiving the response, the front-end parses the layout data and passes it to the rendering engine (`Three.js` or 
equivalent). The engine then interprets the object coordinates, dimensions, and attributes, constructing the 3D scene 
accordingly.

This process ensures a clear separation between data and visualization logic — the back-end provides layout data, while 
the front-end handles rendering. It also allows the system to easily switch between different port configurations by 
simply changing the layout file name in the request.

![Process View – US3.3.2](images/process_view_us3.3.2.svg)

### JSON Format Specification

Each layout follows a predefined schema that contains the elements required for 3D rendering:

```json
{
  "name": "Port Layout A",
  "dimensions": { "width": 1000, "length": 600, "height": 200 },
  "docks": [
    { "id": "Dock A", "x": -400, "y": 0, "z": 0, "width": 150, "length": 300, "height": 20 },
    { "id": "Dock B", "x": -200, "y": 0, "z": 0, "width": 150, "length": 300, "height": 20 }
  ],
  "yards": [
    { "id": "Yard 1", "x": 400, "y": 100, "z": 0, "width": 200, "length": 200, "height": 10 }
  ],
  "warehouses": [
    { "id": "WH1", "x": 350, "y": -200, "z": 10, "width": 100, "length": 150, "height": 40 }
  ]
}
```

The schema may be extended to include optional parameters such as rotation, height, color, or texture reference.
All coordinates are relative to a fixed origin and use consistent units (e.g., meters).

## 5. Implementation

Todo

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