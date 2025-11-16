# US 3.1.4

## 1. Context

The purpose of this task is to provide clear, consistent user feedback inside the Single Page Application (SPA) when 
actions succeed or fail. This includes global notifications (toasts/alerts), inline field validation messages, loading 
indicators during asynchronous operations, and friendly presentation of API errors. This task is part of Sprint B and 
is being implemented for the first time.

### 1.1 List of issues

Analysis: ✅ Done

Design: 📝 To Do

Implement: ✅ Done

Test: ✅ Done

## 2. Requirements

**As** a System User,

**I want** to receive clear feedback when actions succeed or fail in the SPA,

**So that** I understand what happened and can react accordingly.

### Acceptance Criteria

* Success messages must be shown after completing actions like save, update, or deactivate.
* Validation errors must be shown near the affected input fields.
* Loading indicators must be used during asynchronous operations.
* Errors (e.g. due to API calls) must be captured and displayed in a user-friendly format.

### Dependencies

None.

## 3. Analysis

This user story covers UX and integration concerns across the frontend. The SPA already uses Angular and the Angular 
HttpClient; the goal is to standardize how feedback is surfaced to users and to centralize error handling so components 
can be thin and focus on business logic.

Key considerations:
- Provide a small, centralized `NotificationService` that components and services can call to show success, error and 
informational toasts.
- Use Reactive Forms to display field-level validation errors returned from server-side validation.
- Add an HTTP interceptor to normalize API error responses, extract validation errors (field-level) and present general 
failures via the notification system or route navigation when appropriate (e.g., redirect to not-authorized page on 403).
- Ensure loading indicators are simple to use (e.g., a `loading` boolean or a reusable `WithLoading` helper) so long 
operations consistently show feedback.

The implementation should be non-invasive to existing components and prefer to adapt current notification component 
located at `frontend/src/app/layout/notification`.

## 4. Design

To do

## 5. Implementation

This section describes how US 3.1.4 is (or should be) implemented in this repository and gives concrete, 
repository-specific instructions.

- Project chosen and rationale
  - The repository already contains an Angular frontend under the `frontend/` folder (see `angular.json` and 
  `package.json`). For minimal friction and consistency, implement the notifications feature using the existing Angular 
  setup.

- Folder structure (concrete layout present in `frontend/`)
  - `frontend/public/` — static assets (index.html, images, etc.).
  - `frontend/src/app/` — application code.
  - `frontend/src/app/layout/notification/` — notifications component and styles (existing).
  - `frontend/src/app/core/` — core services and helpers (add `notification.service.ts` and `http-interceptors/` here).
  - `frontend/src/app/shared/` — shared UI utilities (spinners, loading directives).

- HTTP client and API integration
  - Angular `HttpClient` is used as the primary HTTP client. Implement an HTTP interceptor (`ApiErrorInterceptor`) that:
    - Captures 4xx/5xx responses.
    - When validation errors are present, returns them to the calling component in a normalized shape so Reactive Forms 
    can display inline messages.
    - For 403 responses, performs a route navigation to the `not-authorized` page (or emits a notification) depending 
    on the context.
    - For 404 responses, allows wildcard routing to show a 404 page.

- Key implementation points
  - `NotificationService` exposes `success(message: string)`, `error(message: string)`, `info(message: string)`, and 
  `clear()`.
  - `notifications.component.ts` renders queued notifications as toasts and is responsible for auto-hide behavior.
  - Components should follow this pattern when performing async operations:
    1. set `loading = true` and show spinner/button disabled state.
    2. call service; on success call `notificationService.success(...)`.
    3. on error, if validation errors exist apply them to the form controls; otherwise call `notificationService.error(...)`.
    4. set `loading = false` in both success and error paths.
  - For permission and routing: an authentication/authorization guard (e.g. `RoleGuard`) should decide between redirecting to `not-authorized` (403) or letting the app show 404 depending on whether the route exists but the user lacks permission or whether the route is unknown. The guard must not log debug messages to the console in production.

- Tooling and linters
  - The project uses the existing `package.json` in `frontend/`. Typical commands are `npm install`, `npm run lint`, `npm run test`.

- Implementation notes specific to this repo
  - Use the existing component folder: `frontend/src/app/layout/notification/`:
    - `notifications.component.ts`
    - `notifications.component.html`
    - `notifications.component.css`
    - `notifications.component.spec.ts` (update tests as needed)
  - Add `frontend/src/app/core/notification.service.ts` and `frontend/src/app/core/http-interceptors/api-error.interceptor.ts`.
  - Add unit tests for `NotificationService` and integration tests for the interceptor and a sample component.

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