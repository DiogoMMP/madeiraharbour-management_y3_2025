# US 3.1.2

## 1. Context

The purpose of this task is to design and implement a unified layout for the Single Page Application (SPA), ensuring
consistent navigation and a cohesive user experience across all modules of the system.
The layout must include a header bar displaying the system or company logo and name, as well as a primary navigation
area (top or side menu) that remains visible at all times. Additional interface elements, such as secondary menus,
breadcrumbs, or a footer, may be included to enhance usability and accessibility.

This unified layout serves as the structural foundation of the SPA, guaranteeing that all screens share the same visual
hierarchy and navigation behavior. Menu options are rendered dynamically according to the authenticated user’s role,
ensuring that each user profile interacts only with the features it is authorized to access. The interface follows a
consistent design system and supports multilingual operation (English and Portuguese).

This task is part of Sprint B and is being implemented for the first time, establishing the visual and navigational
framework upon which all subsequent features will be integrated.

### 1.1 List of issues

Analysis: ✅ Done

Design: ✅ Done

Implement: ✅ Done

Test: ✅ Done

## 2. Requirements

**As a** System User,

**I want** the SPA to provide a unified layout,

**So that** navigation is consistent across the application.

### Acceptance Criteria:

* The application layout must include at minimum:

  * A header bar containing the system/company logo and name.
  * A designated area for primary navigation (e.g., top menu, side menu, or equivalent).
  * These two elements must always be visible, in any circumstance.

* The layout may optionally include:

  * Secondary navigation elements, such as submenus or breadcrumbs.
  * A sidebar, footer, or other auxiliary interface sections to enhance usability.

* Menu options must be rendered dynamically based on the logged-authenticated user's role.

* UI styling must follow a consistent design system/component library.

* It must have multilingual support (e.g.: English and Portuguese).

* The layout must adapt to different screen sizes (desktop orientation first; tablet/mobile
support may be planned).

### Dependencies

US3.2.1 - Implement Authentication and Authorization

## 3. Analysis

In the scope of US3.1.2, this functionality defines the unified layout of the Single Page Application (SPA), ensuring a
consistent navigation structure and user experience across all modules of the system.
The layout establishes a clear and reusable visual framework composed of a header, navigation area, and content
container, which remain persistent across the entire application lifecycle. This guarantees that all views share the
same structure, reinforcing usability and cohesion between features.

The layout architecture is organized into three main components:

* HeaderComponent – displays the system or company logo and name, and may also include language selection and user
profile options.

* SideMenuComponent – provides the primary navigation, dynamically rendering menu items according to the logged user’s
role.

* MainContentComponent – acts as a routing outlet where feature modules are rendered, ensuring modularity and clear
separation of concerns.

Menu options are generated dynamically through the authorization service, which retrieves user roles from the back-end
and filters available routes accordingly. This guarantees both usability and security by preventing unauthorized access.
The interface adopts Angular Material as the design system to ensure stylistic consistency, responsive behavior, and
accessibility compliance. ngx-translate is used to support multilingual functionality (English and Portuguese),
allowing dynamic language switching without page reloads.

## 4. Design

Brief explanation of the design

The layout consists of a ‘shell’ (AppLayout) that organises four main areas: the `Header` (top bar),
the `Nav` (primary side menu), the central content area (router-outlet) and the `Footer` (footer). There is also a
`Notifications` component that displays toasts in the top right corner.

The main design decisions were:
- to use `signals` for reactive state (user, menu, and notifications) avoiding explicit RxJS subscriptions;
- to keep CSS local to each component to facilitate future replacements by a design system;
- delegate menu authorisation and filtering logic to a service (`MenuService`) and i18n logic to the
  `TranslationService`.

This design prioritises simplicity, testability, and ease of demonstration (it is simple to inject a `user` in development mode
to see dynamic changes in the menu).

## 5. Implementation

The following describes the concrete implementation found in this repository (all paths are relative to the project root).
This text is intentionally concise and maps directly to the sources under `frontend/src/app/layout`.

- Shell (app-layout)
  - Files: `frontend/src/app/layout/app-layout.component.ts`, `app-layout.component.html`, `app-layout.component.css`.
  - Responsibility: compose the global page layout. Template order is: `<app-header>` → `<app-notifications>` → main area
    with `<app-nav>` and `<router-outlet>` → `<app-footer>`. In `ngOnInit()` the shell calls
    `AuthService.loadCurrentUser()` to populate the `AuthService.user` signal used by header and nav.

- Header
  - Files: `frontend/src/app/layout/header/header.component.ts`, `.html`, `.css` and
    `frontend/src/app/layout/header/language-switcher/*`.
  - Responsibility: top bar with the language switcher and minimal user/profile actions. The component injects
    `TranslationService` and `AuthService` and reads `AuthService.user` (signal) to show user state.

- Navigation (menu)
  - Files: `frontend/src/app/layout/nav/nav.component.ts`, `.html`, `.css`.
  - Responsibility: render primary navigation. The nav gets the current role from `AuthService.user` and uses
    `MenuService.filteredForRole(role)` to obtain a `Signal<MenuItem[]>`. Because `MenuService.filteredForRole` returns a
    `Signal`, `NavComponent` renders reactively without manual RxJS subscriptions. `Router`/`ActivatedRoute` are used to
    compute the active item for styling.

- Notifications (toasts)
  - Files: `frontend/src/app/layout/notification/notifications.component.ts`, `.html`, `.css`.
  - Responsibility: render toast notifications from `NotificationService.notifications` (a `signal<Notification[]>`).
    Each toast includes a close button that calls `NotificationService.dismiss(id)`. The component uses `aria-live="polite"`.

- Footer
  - Files: `frontend/src/app/layout/footer/footer.component.ts`, `.html`, `.css`.
  - Responsibility: simple footer that exposes the current year and other static information.

Supporting services (where behaviour lives):
- `frontend/src/app/services/auth/auth.service.ts` — exposes `user: Signal<User|null>` and `loadCurrentUser()` used by shell.
- `frontend/src/app/services/menu/menu.service.ts` — exposes `filteredForRole(role)` and returns `Signal<MenuItem[]>`.
- `frontend/src/app/services/notification.service.ts` — exposes `notifications = signal<Notification[]>();` plus `show/dismiss/clear`.
- `frontend/src/app/services/translation/translation.service.ts` — loads `/i18n/{lang}.json`, caches bundles and exposes `translate()`.

Implementation details and rationale
- Signals are used for user, menu and notifications to keep components simple and reactive.
- Components intentionally avoid heavy UI frameworks: styling is plain component-scoped CSS and the structure is
  straightforward to replace later with a design system if desired.
- Tests next to components (`*.spec.ts`) mock signals and provide a minimal `ActivatedRoute` when a Router dependency
  is present to avoid DI errors in TestBed.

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