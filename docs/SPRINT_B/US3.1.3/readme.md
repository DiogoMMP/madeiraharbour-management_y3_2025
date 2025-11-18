# US 3.1.3

## 1. Context

The purpose of this task is to ensure that the Single Page Application (SPA) displays only menu options relevant to
the authenticated user's role, maintaining a clear and secure interface. This functionality implements role-based
access control (RBAC) at the presentation layer, dynamically filtering navigation items according to user permissions.

Additionally, this task prevents unauthorized navigation by blocking access to routes that users attempt to access
directly via URL manipulation, even if those routes are not visible in the menu. This dual-layer protection (UI
filtering + route guarding) guarantees both usability and security.

This task is part of Sprint B and is being implemented for the first time, building upon the unified layout (US 3.1.2)
and authentication infrastructure (US 3.2.1).

### 1.1 List of issues

Analysis: ✅ Done

Design: ✅ Done

Implement: ✅ Done

Test: ✅ Done

## 2. Requirements

**As a** System User with a specific role,

**I want** the SPA to show only the menus relevant to my permissions,

**So that** the interface remains clear and I can only access allowed features.

### Acceptance Criteria

* ***AC01***: Menu options must be rendered dynamically based on the logged-authenticated user's role.
* ***AC02***: Navigation to unauthorized sections must be prevented (even if manually typed in the URL).

### Dependencies

* US 3.1.2 - Implement Unified Layout for SPA
* US 3.2.1 - Implement Authentication and Authorization

## 3. Analysis

In the scope of US 3.1.3, this functionality implements role-based access control (RBAC) at the frontend layer,
ensuring that users see only the navigation options they are authorized to access, and preventing unauthorized
navigation attempts.

The implementation consists of two complementary mechanisms:

1. **Dynamic Menu Filtering** – The navigation menu is dynamically filtered based on the authenticated user's role.
   Each menu item in the system is associated with a list of allowed roles. When the menu is rendered, only items
   matching the current user's role are displayed, ensuring a clean and relevant interface.

2. **Route Guard Protection** – Even if a user manually types a URL or attempts to navigate via browser history,
   the `RoleGuard` service intercepts the navigation and validates whether the target route is allowed for the
   user's role. Unauthorized access attempts result in an automatic redirect to a safe location (e.g., home page).

The architecture leverages Angular signals for reactive state management, ensuring that menu updates occur
automatically when the user's authentication state changes (e.g., after login or logout).

Key components involved:

* **MenuService** – Maintains the complete menu structure with role annotations and exposes a `filteredForRole()`
  method that returns a reactive signal containing only the menu items relevant to a given role.

* **RoleGuard** – Implements Angular's `CanActivateChild` interface to protect child routes. It builds an allowed
  route list from the menu structure and a hidden allowlist, then checks if the requested URL matches any allowed
  route.

* **AuthService** – Provides the current user's role via a signal (`user.role`), enabling reactive role-based
  filtering throughout the application.

* **NavComponent** – Consumes the filtered menu signal and renders navigation items dynamically. Because the menu
  is a signal, the component automatically re-renders when the user's role changes.

This design ensures both usability (users see only relevant options) and security (unauthorized routes are blocked),
with minimal coupling between components and straightforward testability.

## 4. Design

Brief explanation of the design

The role-based menu filtering and navigation protection design consists of two primary components working in tandem:
the `MenuService` (responsible for menu structure and filtering logic) and the `RoleGuard` (responsible for route
protection).

The main design decisions were:

- **Signal-based reactivity** – Use Angular signals for the user role and filtered menu, enabling automatic UI updates
  when authentication state changes without explicit RxJS subscriptions.

- **Declarative menu structure** – Define the complete menu hierarchy with role annotations in a single location
  (`MenuService`), making it easy to maintain and audit access control rules.

- **Recursive filtering algorithm** – Implement a recursive filter that supports arbitrary menu depth, ensuring parent
  items remain visible if any child item is accessible to the user's role.

- **Dual-layer protection** – Combine UI filtering (menu visibility) with route guarding (navigation prevention) to
  ensure security even if users attempt URL manipulation.

- **Hidden allowlist** – Support routes that are accessible but not displayed in the menu (e.g., edit pages accessed
  via row actions), managed centrally in the `RoleGuard`.

This design prioritizes security, maintainability, and user experience. The separation of concerns between menu
rendering and route protection allows each mechanism to be tested independently while providing defense-in-depth.

## 5. Implementation

The following describes the concrete implementation found in this repository (all paths are relative to the project root).
This text is intentionally concise and maps directly to the sources under `frontend/src/app/services` and `frontend/src/app/guards`.

### MenuService

- **File**: `frontend/src/app/services/menu/menu.service.ts`
- **Responsibility**: Maintains the complete menu structure with role annotations and provides filtering logic.

Key implementation details:

- **Menu structure**: The `all` signal holds the complete menu hierarchy as an array of `MenuItem` objects. Each item
  includes:
  - `id`: unique identifier
  - `labelKey`: i18n translation key
  - `route`: optional route path
  - `roles`: array of allowed roles (`Role[]`)
  - `children`: optional nested menu items

- **filteredForRole method**: Returns a computed signal that filters the menu based on the provided role. The method
  accepts either a static `Role` value or a function returning a role (signal/computed), enabling reactive updates.

- **Recursive filtering algorithm**: The `filterItem` helper function recursively processes menu items:
  1. Recursively filter children first
  2. Include an item if either:
     - Its `roles` array includes the current role, OR
     - Any of its filtered children remain (parent visibility for accessible children)
  3. Return a shallow copy with or without children depending on the filter result

- **Signal-based reactivity**: Because `filteredForRole` returns a computed signal, components consuming it automatically
  re-render when the user's role changes, without manual subscription management.

Example menu structure snippet:

```
{
    id: 'vessels',
        labelKey: 'MENU.VESSELS',
        roles: ['admin', 'user', 'guest'],
        children: [
        { id: 'vessels.list', labelKey: 'MENU.VESSELS_LIST', route: '/vessels', roles: ['admin', 'user', 'guest'] },
        { id: 'vessels.add', labelKey: 'MENU.ADD_VESSEL', route: '/vessels/register', roles: ['admin', 'user', 'guest'] }
    ]
}
```

### RoleGuard

- **File**: `frontend/src/app/guards/role.guard.ts`
- **Responsibility**: Implements Angular's `CanActivateChild` interface to protect routes from unauthorized access.

Key implementation details:

- **canActivateChild method**: Intercepts navigation attempts and validates authorization:
  1. Retrieves the current user's role from `AuthService.role`
  2. Builds a list of allowed routes by:
     - Filtering the menu for the user's role using `MenuService.filteredForRole`
     - Recursively collecting all route paths from menu items
     - Adding hidden allowlist routes (accessible but not in menu, e.g., `/storage-areas/update`)
  3. Checks if the requested URL matches any allowed route using `isUrlAllowedByRoute`
  4. Returns `true` if authorized, or redirects to `/home` if unauthorized

- **isUrlAllowedByRoute method**: Performs URL matching logic:
  - Exact match: `url === allowedRoute`
  - Subpath match: `url.startsWith(allowedRoute + '/')` (allows child routes)

- **Hidden allowlist**: Some routes are accessible but not shown in the menu (e.g., edit pages). These are maintained
  in the `hiddenAllowed` array within the guard:

```typescript
const hiddenAllowed: string[] = [
  '/storage-areas/update'
];
```

- **Redirect behavior**: Unauthorized navigation attempts result in a redirect to `/home` using
  `this.router.parseUrl('/home')`.

### Integration with NavComponent

- **File**: `frontend/src/app/layout/nav/nav.component.ts`
- **Responsibility**: Renders the filtered menu in the navigation UI.

The NavComponent:

1. Injects `MenuService` and `AuthService`
2. Reads the current user's role from `AuthService.user` signal
3. Calls `MenuService.filteredForRole(role)` to get a computed signal of filtered menu items
4. Binds the filtered menu signal to the template using Angular's signal syntax
5. Automatically re-renders when the role changes (reactive)

### Integration with AuthService

- **File**: `frontend/src/app/services/auth/auth.service.ts`
- **Responsibility**: Provides the current user's role via a signal.

The AuthService exposes:

- `user` signal: contains the authenticated user object (or null if not authenticated)
- `role` computed: returns the current user's role (or 'guest' as default)
- `loadCurrentUser()` method: fetches the current user from the backend and updates the signal

The role signal is consumed by both `MenuService.filteredForRole()` and `RoleGuard.canActivateChild()`, ensuring
consistent authorization logic across menu rendering and navigation protection.

### Dependency Injection and Configuration

- **MenuService** and **RoleGuard** are registered with `providedIn: 'root'`, making them singleton services available
  application-wide.

- **RoleGuard** is applied to child routes in the routing configuration (typically in `app.routes.ts`):

```
{
  path: '',
  component: AppLayoutComponent,
  canActivateChild: [RoleGuard],
  children: [
    // protected routes
  ]
}
```

### Testing Considerations

- **MenuService tests**: Verify that `filteredForRole` correctly filters menu items based on role, handles nested
  children, and maintains parent visibility when children are accessible.

- **RoleGuard tests**: Mock `AuthService.role` and `MenuService.filteredForRole`, then verify that:
  - Authorized routes return `true`
  - Unauthorized routes return a redirect UrlTree to `/home`
  - Hidden allowlist routes are accessible
  - Subpath matching works correctly

- **Integration tests**: Test the full flow: authenticate as a specific role, navigate to various routes, and verify
  both menu visibility and navigation protection work together correctly.

## 6. Integration / Demonstration

The role-based menu filtering and navigation protection functionality is integrated into the frontend application and
works seamlessly with the authentication system. The integration ensures that users see only relevant menu options and
cannot access unauthorized routes.

### Integration flow (concrete):

1. **Authentication**: User logs in via `AuthService`, which loads the current user and populates the `user` signal
   with role information.

2. **Menu rendering**: `NavComponent` reads the user's role from `AuthService.user` signal and calls
   `MenuService.filteredForRole(role)` to get a filtered menu. The menu automatically updates when the role changes.

3. **Navigation protection**: When the user attempts to navigate (via menu click or URL), `RoleGuard.canActivateChild`
   intercepts the navigation, validates the route against allowed routes for the user's role, and either permits or
   redirects.

4. **Reactive updates**: Because the implementation uses Angular signals, any change to the authentication state
   (login, logout, role change) automatically triggers menu re-rendering without manual subscriptions.

### How to run and test locally (quick demo):

1. **Start the application**:

   ```powershell
   # Backend (from project root)
   dotnet run --project src/WebApi/Api
   
   # Frontend (in separate terminal)
   cd frontend
   npm start
   ```

2. **Open the application**: Navigate to `https://localhost:4200` (or the configured port) in your browser.

3. **Test menu filtering by role**:

   - **Before login**: Observe the menu shows only options for 'guest' role
   - **Login as admin**: Click "Login with Google" (or configured auth) → authenticate → observe menu expands to show
     admin-specific options
   - **Login as different role**: Log out and log in as a different role (user, logistics-operator) → observe menu
     changes dynamically

4. **Test navigation protection**:

   - **Authorized route**: Navigate to an allowed route (e.g., `/vessels`) → page loads successfully
   - **Unauthorized URL**: Manually type an unauthorized route in the address bar (e.g., `/admin-only-page` if not
     admin) → observe automatic redirect to `/home`
   - **Hidden allowlist route**: Navigate to `/storage-areas/update` (not in menu but allowed) → page loads if
     authorized

5. **Verify in DevTools**:

   - Open browser DevTools → Console
   - Watch for navigation events and guard logs (if logging is enabled)
   - Check Network tab → verify no unauthorized API calls are made

6. **Test cookie-based session**:

   - Open DevTools → Application → Cookies → verify HttpOnly cookie present after login
   - Refresh page → observe session restored (no re-login needed)
   - Click "Logout" → verify cookie deleted and menu reverts to guest state

### Expected behavior:

- **Menu visibility**: Only menu items matching the user's role are displayed
- **Parent visibility**: Parent menu items remain visible if any child is accessible (even if parent itself is not
  directly accessible)
- **Navigation blocking**: Typing unauthorized URLs redirects to `/home`
- **Reactive updates**: Menu updates automatically on login/logout without page refresh
- **Hidden routes**: Routes in hidden allowlist are accessible but not shown in menu

### Common issues and troubleshooting:

- **Menu not updating after login**: Ensure `AuthService.loadCurrentUser()` is called in `AppLayoutComponent.ngOnInit()`
  and that the `user` signal is properly populated.

- **Guard not blocking unauthorized routes**: Verify `RoleGuard` is applied to child routes in routing configuration
  using `canActivateChild: [RoleGuard]`.

- **All routes blocked**: Check that `MenuService.filteredForRole` returns correct routes for the role and that
  `RoleGuard` combines menu routes with hidden allowlist.

- **TypeScript errors**: Ensure `Role` type is properly imported from `AuthService` in both `MenuService` and
  `RoleGuard`.

### Testing the implementation:

Run frontend tests to verify menu filtering and guard behavior:

```powershell
cd frontend
npm test
```

Key test scenarios:

- **MenuService tests**: Verify `filteredForRole` returns correct items for each role
- **RoleGuard tests**: Mock auth state and verify guard allows/blocks routes appropriately
- **NavComponent tests**: Verify menu renders filtered items correctly

This integration documentation maps directly to the concrete implementation in the project and should help developers
and QA validate the role-based access control functionality.

## 7. Observations

Implementation notes and sources used:

- **Frameworks and libraries**: Angular for SPA development, Angular Router for navigation and route guards, Angular
  signals for reactive state management.
- **Architecture**: Component-based architecture with clear separation between presentation (NavComponent), business
  logic (MenuService, RoleGuard), and authentication state (AuthService).
- **Design patterns**: 
  - **Guard pattern**: `RoleGuard` implements `CanActivateChild` to intercept and validate navigation
  - **Service layer**: Centralized menu structure and filtering logic in `MenuService`
  - **Signal-based reactivity**: Reactive state management using Angular signals instead of RxJS observables
- **Security considerations**:
  - Dual-layer protection: UI filtering + route guarding ensures defense-in-depth
  - Hidden allowlist supports routes accessible but not visible in menu
  - Automatic redirect on unauthorized access prevents error pages
- **Internationalization**: Menu items use `labelKey` for i18n translation keys, supporting multilingual operation
- **Testing approach**: Unit tests for services and guards with mocked dependencies; integration tests for full
  navigation flows
- **Best practices followed**:
  - Single responsibility: Each component/service has a clear, focused purpose
  - Declarative menu structure: Easy to maintain and audit
  - Reactive updates: Automatic UI updates on state changes without manual subscriptions
  - Type safety: Strong TypeScript typing for roles and menu items
