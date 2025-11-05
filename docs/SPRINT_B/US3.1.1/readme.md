# US 3.1.1

## 1. Context

The purpose of this task is to set up the Single Page Application (SPA) using a modern web framework such as Angular, React, or Vue, ensuring that future features can be developed in a scalable and maintainable way.
The team must define a modular folder structure that clearly separates components, services, pages, and routing, promoting clean architecture and reusability. Additionally, the SPA must integrate a reliable HTTP client, such as Axios or Fetch, to handle REST API communication with the back-end.
This task is part of Sprint B and is being implemented for the first time.

### 1.1 List of issues

Analysis: ✅ Done

Implement: ✅ Done

## 2. Requirements

**As** a Project Manager,

**I want** the team to set up the SPA using a modern framework,

**So that** future features can be developed in a maintainable way.

### Acceptance Criteria

* SPA must be built using a framework such as Angular, React or Vue.
* A modular folder structure (e.g., components, services, pages, routing) is required.
* The SPA must adopt a well-founded HTTP client (e.g., Axios/Fetch) for REST API consumption.

### Dependencies

None.

## 3. Analysis

In the scope of US3.1.1, this functionality establishes the foundation for the system’s front-end by setting up the 
Single Page Application (SPA) using a modern framework such as Angular, React, or Vue. This setup ensures that future 
features can be developed in a modular, maintainable, and scalable way, aligning with software engineering best 
practices and supporting long-term project evolution.

The SPA architecture is structured around reusable components, dedicated services for data access, and clear routing 
mechanisms that promote separation of concerns. This modular approach allows independent development and testing of 
each feature while maintaining consistency across the application.

The SPA interacts with the system’s back-end exclusively through RESTful APIs, using a well-established HTTP client 
(e.g., Axios or Fetch) to handle asynchronous communication, error handling, and data transformation. This guarantees 
interoperability, reliability, and compliance with the defined system architecture.

## 4. Implementation

This section describes how US 3.1.1 was implemented in this repository and gives concrete, repository‑specific instructions.

- Project chosen and rationale
  - The repository already contains an Angular frontend under the `frontend/` folder (see `angular.json` and 
  `package.json`). For consistency and minimal setup friction we implemented the SPA using Angular.

- Folder structure (concrete layout present in `frontend/`)
  - `frontend/public/` — static assets (index.html, images, etc).
  - `frontend/src/app/` — feature modules and components.
  - `frontend/src/app/core/` — core services, shared HTTP client wrappers and global models.
  - `frontend/src/app/features/` — feature folders (e.g., `vessel`, `dock`, `staff`) where components, services and 
  routing for each feature live.
  - `frontend/e2e/` — end‑to‑end tests (if generated).

- HTTP client and API integration
  - The Angular HttpClient is used as the primary HTTP client. A small wrapper service (`CoreHttpService`) centralizes 
  base URL, error handling and authorization headers.
  - The SPA consumes the backend REST API (routes under `/api/...`) exposed by `WebApi/Api`. During development we use 
  a proxy configuration (`frontend/proxy.conf.json`) to forward `/api` requests to the backend server port.

- Key implementation points
  - Services return typed DTOs matching the backend `DataModel.DTO` shapes (e.g., `VesselTypeDTO`). Keep DTOs in sync 
  with backend when making changes.
  - Components are small and focused: presentational components receive data via @Input and raise events via @Output; 
  smart/container components call services and map responses into component state.
  - Routing is feature based (lazy loading where appropriate) and configured in `frontend/src/app/app-routing.module.ts`.
  - Environment configuration is in `frontend/src/environments/`; `environment.ts` points to the dev backend through 
  the proxy.

- Validation and client‑side checks
  - Basic input validation is done using Angular Reactive Forms. Client validation mirrors the service/domain 
  constraints (e.g., vessel name format) to provide quicker feedback; server validation remains authoritative.

- Tooling and linters
  - The project uses the existing `package.json` in `frontend/`. Typical commands are `npm install`, `npm run lint`, 
  `npm run test`.

- Implementation notes specific to this repo
  - No new special value‑object mapping was needed on the frontend — value objects are represented by simple typed 
  fields in DTOs.
  - For local development the repository includes `run-api.bat` / `run-api.sh` to start the backend; use the Angular 
  dev server concurrently to exercise the full stack.

## 5. Observations

Implementation notes and sources used:

* Frameworks and libraries: Angular for SPA development, Angular Router for navigation, and Angular HttpClient for
  REST API communication.
* Architecture: Modular and feature-based structure following best practices for scalable Angular applications (modules,
  components, services, routing).
* Design & UI: Angular Material for a consistent and responsive user interface, adopting Material Design guidelines.
* Internationalization: ngx-translate for multilingual support (English, Portuguese and Spanish).
* Development setup: Node.js and npm for dependency management and build automation; project generated via Angular CLI.
* Coding standards: TypeScript strict mode enabled and ESLint adopted for code quality assurance.