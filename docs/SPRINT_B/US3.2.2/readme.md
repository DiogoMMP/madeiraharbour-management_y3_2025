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

* ***AC01***  After authentication through IAM, the system must retrieve the user’s internal role automatically.  
* ***AC02***  Role data must be loaded from the local authorization store or configuration linked to IAM identity.  
* ***AC03***  If no internal role is assigned, access must be denied with an appropriate message.  
* ***AC04***  The role information must persist during the session (token-based).  
* ***AC05***  The system must handle expired or invalid tokens gracefully.  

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
* **UserSession** – stores token data and the active role for the current session.  
* **Role** – encapsulates access rules.  

![Domain Model – Authentication and Role Loading](../../global_artifacts/analysis/images/3.2.2_auth_role_model.svg)

---

## 4. Design

### Level 1 – Process View

This functionality extends the authentication workflow. After successful IAM login, the system loads the internal user role and initializes session context.  

Process steps:  

1. User authenticates through IAM login page.  
2. IAM redirects back to system with a valid access token.  
3. System validates token, extracts user identity, and queries internal database for role.  
4. Role is attached to session context and sent to UI.  
5. UI renders authorized features accordingly.  

![Level 1 – Process View US 3.2.2](images/level1_process_view_us3.2.2.svg)

---

### Level 2 – Process View

Detailed UI ↔ Backend interaction:

1. User logs in via IAM redirect (handled by front-end).  
2. Front-end sends IAM token to API endpoint `POST /api/Auth/verify`.  
3. Back-end validates token and retrieves IAM identity data.  
4. API queries `UserRepository` for existing record by IAM userId.  
5. Repository returns user with associated role.  
6. API issues application session token (JWT) embedding the role claim.  
7. UI stores token and adjusts visible features (menus, buttons).  

**Postconditions**  

* The user’s role is loaded and included in the session token.  
* Unauthorized users (no role) receive a 403 Forbidden response.  

![Level 2 – Process View US 3.2.2](images/level2_process_view_us3.2.2.svg)

---

### Level 3 – Process View

Internal components and responsibilities:

1. `AuthController` receives token and calls `AuthService.ValidateAndLoadRole()`.  
2. `AuthService` validates IAM token (via IAM SDK or OAuth2 introspection).  
3. `AuthService` calls `UserService.GetUserByIAMId()` to find internal mapping.  
4. If found, `RoleService.GetRoleByUser()` returns the assigned role.  
5. `AuthService` generates local JWT including role claim.  
6. Result returned to client (success or 403).  

**Postconditions**  

* User authenticated and authorized role embedded in session.  
* Token validity managed by security middleware.  

![Level 3 – Process View US 3.2.2](images/level3_process_view_us3.2.2.svg)

---

### Level 4 – Process View

Runtime/deployment notes:  

* **WebAPI** hosts controllers for authentication and user management.  
* **Application** layer: `AuthService`, `UserService`, `RoleService`.  
* **DataModel**: EF Core entities `User`, `Role`, `UserRoleAssignment`.  
* IAM provider (OAuth2/OpenID) runs externally and issues tokens validated by API middleware.  
* HTTPS enforced; tokens stored securely (HttpOnly cookies or Authorization header).  

![Level 4 – Process View US 3.2.2](images/level4_process_view_us3.2.2.svg)

---

## 5. Implementation

The implementation integrates IAM authentication with internal authorization logic:  

* **Application Layer**  
  * `AuthService` – validates IAM tokens and loads internal role.  
  * `UserService` – retrieves user and role mapping.  
  * `TokenService` – issues application JWT with embedded role claim.  

* **DTOs**  
  * `AuthResponseDTO` (`userId`, `email`, `role`, `accessToken`, `expiresAt`).  

* **API Layer**  
  * `POST /api/Auth/verify` → validate IAM token and return session JWT.  
  * `GET /api/Auth/me` → return user info and role from current token.  

* **Repositories**  
  * `UserRepository.GetUserByIAMId()` – loads user from DB.  
  * `RoleRepository.GetRoleById()` – retrieves internal role.  

* **Error Handling**  
  * 401 Unauthorized – invalid IAM token.  
  * 403 Forbidden – no internal role assigned.  
  * 500 Internal Server Error – system fault.  

---

## 6. Integration / Demonstration

**Flow**  

1. User authenticates via IAM redirect.  
2. Token sent to `/api/Auth/verify`.  
3. API validates and loads internal role.  
4. Response returns user info + internal JWT.  
5. UI stores token → menus and features adapt to permissions.  

**Example Response**  

```json
{
  "userId": "123456",
  "email": "officer@port.pt",
  "role": "PortAuthorityOfficer",
  "accessToken": "eyJhbGciOi...",
  "expiresAt": "2025-11-02T13:00:00Z"
}
```  

**Expected Result** → The user is logged in with correct role context and can access permitted endpoints.  

---

## 7. Observations

* This US bridges IAM authentication with the internal RBAC model.  
* Depends heavily on US 3.2.1 (authentication) and US 3.2.5 (role definition).  
* Reinforces the principle of least privilege and enhances system security.  
* Tokens include the role claim, minimizing DB lookups during session.  
* Provides a foundation for endpoint-based authorization (US 3.2.4).  
