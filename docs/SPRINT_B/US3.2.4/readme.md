# US 3.2.4

## 1. Context

The purpose of this User Story is to ensure the system restricts access to actions and features based on the user's 
role (RBAC) and/or attributes (ABAC), preventing unauthorized operations. This protects sensitive resources on the 
back-end and ensures the UI only shows what the user is authorized to view or perform.

### 1.1 Task list

Analysis: ✅ Done

Design: ✅ Done

Implement: ✅ Done

Test: ✅ Done

## 2. Requirements

**As** a System User,

**I want** the system to restrict access to actions and features based on my role,

**So that** I cannot perform unauthorized operations.

### Acceptance Criteria

* On the back-end side:
  * Each REST API route must enforce role-based access control (RBAC) and/or attribute based access control (ABAC) as 
  needed to enforce the applicable business rules.
  * Unauthorized requests must return proper HTTP status codes (e.g., 403 Forbidden).
  * Logs must record unauthorized attempts.
* On the front-end side:
  * Front-end routes must check for the user’s authorization before rendering pages.
  * Direct URL access to unauthorized pages must be prevented.
  * A default “Access Denied” or “Not Authorized” page must be shown when needed.

### Dependencies

- US3.2.1 - Implement Authentication and Authorization (provides the authentication mechanism, token/claims model and 
server-side auth plumbing required by this story).
- US3.1.2 - SPA Unified Layout (provides the application shell, routing and menu rendering used by front-end guards 
and the `Access Denied` route).

## 3. Analysis

To satisfy this user story both application sides must be considered:

### 3.1. Back-end
- Apply authorization policies per route/action in the Web API (use [Authorize] attributes, policies/roles, and 
handlers for ABAC).
- Implement custom authorization handlers when logic depends on resource attributes (for example: compare OwnerId with 
the user's claim, or validate numerical limits allowed for a specific role).
- Ensure read-only endpoints have more permissive rules while mutating operations (POST/PUT/DELETE) require stricter 
roles/conditions.
- Normalize responses: when a user is authenticated but not authorized, return 403 Forbidden (401 means unauthenticated).
- Log unauthorized attempts with sufficient audit context (user id, claims, route, minimal payload, timestamp).

### 3.2. Front-end
- Implement route guards (e.g., Angular `CanActivate`) that check authentication/authorization state before allowing 
navigation.
- Hide or remove UI elements that trigger actions the user is not allowed to perform (buttons, menus), to avoid 
accidental attempts.
- Intercept 403 API responses and redirect to the `Access Denied` page with a helpful message.
- Protect direct URL loads by performing authorization checks on app bootstrap or before rendering protected routes.

Security and Observability
- Ensure sensitive information is not written to logs (filter sensitive payloads); logs should include only relevant 
metadata.
- Implement metrics/alerts to detect spikes in unauthorized attempts.

## 4. Design

Design is straightforward: each endpoint declares its authorization rules (policies/roles). For attribute-based rules, 
implement Authorization Handlers on the server that evaluate the user's claims against resource attributes. On the 
front-end, use route guards and an `AccessDenied` component that is displayed when a user lacks permissions.

## 5. Implementation

Below is a process-oriented description of how authorization, request handling and unauthorized logging should be executed
in the system, without referring to specific method names or code-level details. The goal is to be precise about who does
what and when so implementers follow consistent responsibilities.

### 5.1. Back-end

1. Request reception and authentication
   - Incoming HTTP requests enter the pipeline and are subject to general middleware (CORS, HTTPS redirection, etc.).
   - The authentication stage validates credentials and, on success, attaches an authenticated identity with claims and
     roles to the request context. If authentication fails the pipeline returns an unauthenticated response and
     processing stops.

2. Authorization decision: placement and responsibilities
   - Authorization checks must occur before any state-changing operation is executed. There are two complementary
     enforcement points:
     - Route-level enforcement: the routing/controller layer enforces coarse-grained rules (for example: role-based
       restrictions applicable to the endpoint as a whole). This prevents unauthorized invocation early in the
       pipeline.
     - Business/service-level enforcement: when authorization depends on resource attributes (ABAC) or dynamic conditions
       (ownership, time windows, quotas), the service layer that loads or mutates the resource must perform fine-grained
       checks using fresh resource state. These checks must run close to the data access point to avoid TOCTOU issues.
   - The authorization decision uses the user's claims/roles and the resource's relevant attributes to return an allow/deny
     outcome. If denied for an authenticated user, the request should not perform the operation and a 403 Forbidden
     response should be returned.

3. Execution and consistency guarantees
   - For allowed requests, the application executes business logic and persistence operations. Implementations should
     ensure transactional integrity for mutating operations and avoid partial side-effects when authorization or
     validation fails mid-flow.
   - Keep authorization checks idempotent and side-effect free: the check itself should not modify the resource state.

4. Access logging responsibilities
   - A dedicated access-logging component records access attempts. The logging component should be invoked after the
     authorization decision is known so logs reflect the final result (allowed or denied).
   - The logging component must be careful with data privacy: store only non-sensitive metadata useful for audit and
     investigation (user identifier or anonymous marker, roles or summary of claims, route/method, response status code,
     timestamp, remote IP). Do not persist full request bodies with sensitive contents unless a secure, audited mechanism
     is used.
   - Prefer centralized logging logic (middleware or a dedicated pipeline step) to avoid duplicated logging code across
     controllers; however, allow services to emit contextual audit events when they detect business-specific reasons for
     denial (for example: quota exceeded or time-based restriction) so logs contain useful denial reasons without
     exposing sensitive data.

### 5.2. Front-end

1. Initialization and user profile
   - On application startup, the front-end resolves the current session identity and obtains the user's roles/claims that
     drive UI decisions (menu generation, visibility of actions, and route guards).

2. Navigation and guard evaluation
   - The client routing layer performs pre-navigation checks against declared route requirements.
   - If a route's requirement is role-based and the client lacks the role, redirect to the `Access Denied` page immediately.
   - If the route requires attribute-based checks that depend on fresh server data, the client should fetch the minimal
     resource metadata needed to make the decision or defer full navigation until the server confirms access. Avoid
     making client-only attribute decisions that could be stale or manipulated.

3. UI availability vs enforcement
   - Hiding UI elements (buttons, menu items) is a convenience and reduces accidental attempts but is not a security
     boundary. The back-end must always enforce authorization. The front-end's role is to improve UX and reduce friction.

4. Handling runtime server responses
   - A central response handler must interpret 401 and 403 responses from the API:
     - 401: trigger the authentication flow (redirect to login or refresh token flow) because the user is unauthenticated.
     - 403: navigate to the `Access Denied` page and optionally show a localized, non-technical explanation.

Testing and verification (practical guidance)

- Unit tests: test authorization logic in isolation by simulating different identities and resource attributes and asserting
  the expected allow/deny outcome for both RBAC and ABAC scenarios.
- Integration tests: exercise the full request pipeline (authentication → authorization → action → logging) with test
  identities to assert correct HTTP status codes and that access-log entries are created for denied attempts.
- End-to-end tests: simulate user flows in the SPA to validate that role-based menu rendering, route guards and runtime
  error handling (401/403) behave as intended.

Operational and implementation notes

- Keep authorization policies and attribute definitions documented and version-controlled so the decision criteria are
  auditable and testable.
- Avoid duplicating authorization logic in many places. Use route-level guards for broad constraints and service-level checks
  for resource-sensitive decisions.
- Ensure logs are structured and include a denial reason code (not necessarily a user-facing message) to aid investigations
  and monitoring while keeping PII out of logs.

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
