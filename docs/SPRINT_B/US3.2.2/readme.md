# US 3.2.2

## 1. Context

The purpose of this task is to ensure that, once a user authenticates via the institutional Identity and Access Management (IAM) provider, the system automatically loads the corresponding internal authorization role.  
This allows the system to apply access rules dynamically and ensures that users only interact with functionalities permitted by their role.  
This task belongs to **Sprint B** and builds on the authentication mechanisms from **US 3.2.1** and the role management capabilities from **US 3.2.5**.

### 1.1 List of issues

Analysis: ✅ Done  
Design: ✅ Done  
Implement: ✅ Done  
Test: ✅ Done  

---

## 2. Requirements

**As** a System User,  
**I want** the system to automatically load my internal authorization role after authentication,  
**So that** I gain access only to the features permitted by my role.  

### Acceptance Criteria

* ***AC01***  After authentication through IAM, the SPA must retrieve the user’s internal role automatically from the backend.  
* ***AC02***  Role data must be loaded from the local authorization store (the application user record) linked to the external identity.  
* ***AC03***  If the user has no assigned role, or the user is inactive, access must be denied and the user must see an appropriate message.  
* ***AC04***  The role information must persist during the session (session is implemented with an HttpOnly cookie on the API: cookie-based session, not a client-stored JWT).  
* ***AC05***  The system must handle expired or invalid sessions/tokens gracefully (backend returns 401/403 and the SPA redirects/shows a not-authorized message).

### Dependencies

* **US 3.2.1 – Authenticate using IAM provider** (provides identity and token).  
* **US 3.2.5 – Administrator assigns internal role(s) to a user** (defines the data this US consumes).  
* **US 3.2.3 – Maintain secure session** (ensures session validity).  
* **US 3.2.4 – Restrict access to actions/features based on role** (depends on role loading).  
* **US 3.1.3 – Show only menus relevant to my permissions** (UI adapts to loaded role).  

---

## 3. Analysis

This user story connects the **authentication phase** with the **authorization layer**.  
Once the IAM confirms user identity, the system queries its local store for the user’s assigned role (defined in US 3.2.5).  
That role determines UI visibility, API access, and back-end permissions.  

The relevant domain aggregates are:  

* **UserAccount** – holds IAM identifiers (`userId`, `email`) and internal references.  
* **UserSession** – stores session cookie data and the active role for the current session.  
* **Role** – encapsulates access rules.  

---

## 4. Design (implementation-aligned)

This section describes the actual implemented flow (concise, no sequence diagrams):

Process steps (SPA ↔ Backend):

1. User authenticates via the external IAM provider (Google in the current implementation) and the frontend receives a provider credential (ID token).
2. The SPA sends the provider credential to the backend endpoint POST /api/auth/google. The backend validates the provider token.
3. If the provider token maps to a local user (or can be linked to one by email), the backend returns user info and sets an HttpOnly cookie named `user-id` to establish a session.
4. The SPA calls GET /api/me (used on app initialization) to retrieve the current user record, including the assigned role.
5. The frontend stores the user in client state (in-memory signal) and renders menu/options according to the role.

Postconditions and error handling:

* If the backend cannot find a local user for the external identity, it returns 404 (the SPA may prompt the administrator or show an appropriate message).
* If the user exists but is inactive, the backend returns 401 Unauthorized; the SPA treats this as denied access and redirects to login or shows an error.
* If the user has no role or lacks permission to access a specific endpoint, the backend may respond with 403 Forbidden; the SPA shows a not-authorized page.
* Session persistence is achieved via the `user-id` cookie; the SPA sends requests with credentials and calls GET /api/me to load role and user info on startup.

---

## 5. Implementation (concrete endpoints and behavior)

* Frontend behavior
  * The SPA uses the following backend endpoints in the current implementation:
    * POST /api/auth/google — receives provider credential from the SPA (body: { Credential }) and returns the user object on success while setting the session cookie `user-id`.
    * GET /api/me — returns the current user when the `user-id` cookie is present; used during app initialization to load the user and role into client state.
    * POST /api/auth/logout — clears server-side session cookie.
    * GET /api/auth/whoami and GET /api/auth/check-role/{role} exist for debugging/role checks when authenticated (require Authorization header via configured auth middleware).
  * The SPA stores the current user only in client memory (signal) and relies on the cookie-based session for persistence across browser sessions while the cookie is valid.
  * The frontend shows/hides menu items according to the loaded `role` (see `AuthService.user` and the navigation components).

* Backend behavior
  * The backend validates the external provider token (Google ID token) and attempts to map it to an internal user.
  * If mapping is successful and the user is active, the backend sets an HttpOnly `user-id` cookie and returns the user record including the role.
  * If the user is not found, the backend returns 404 with information for account creation.  
  * If the user is inactive, the backend returns 401 Unauthorized.
  * Role information is part of the returned user object and is consumed by the SPA to render menus and guard routes.

* Error handling summary
  * 401 Unauthorized — invalid credential, inactive user, or missing/expired session: SPA redirects to login.
  * 403 Forbidden — user authenticated but not authorized to perform the attempted action: SPA navigates to not-authorized page.
  * 404 Not Found — no local user found for the external identity (account must be created/linked by admin).

---

## 6. Integration / Demonstration (how the SPA uses it)

Typical app initialization flow implemented in the SPA:

1. On startup the SPA calls GET /api/me (handled by `AuthService.loadCurrentUser()` in the frontend) with credentials (cookies).
2. If the API returns a User object, the SPA stores it in `AuthService.user` and the navigation (`NavComponent`) renders menus filtered by the role.
3. If the API returns 401, the SPA clears user state and navigates to the login page.

Example user object returned by GET /api/me (simplified):

{
  "id": "123456",
  "name": "officer@port.pt",
  "role": "PortAuthority",
  "locale": "en"
}

Expected result — The user is logged in and the SPA displays menus and features according to the loaded internal role.

---

## 7. Observations

* The implemented flow uses a server-set HttpOnly cookie named `user-id` for session persistence instead of embedding a JWT in client storage.  
* The SPA relies on GET /api/me to retrieve the user and role at initialization and reacts to 401/403 responses as described above.  
* This design minimizes sensitive data stored in the browser and centralizes session validation on the backend.
