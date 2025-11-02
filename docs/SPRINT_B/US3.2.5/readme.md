# US 3.2.5

## 1. Context

The purpose of this task is to enable **Administrators** to assign or update internal authorization roles for users authenticated via the external IAM provider.  
This ensures that each user can only access features appropriate to their responsibilities and reinforces the system’s role-based access control (RBAC) model.  
This task belongs to **Sprint B** and builds upon the authentication features introduced in Sprint B (US 3.2.1 → US 3.2.4).

### 1.1 List of issues

Analysis: ✅ Done  
Design: ✅ Done  
Implement: ✅ Done  
Test: ✅ Done  

---

## 2. Requirements

**As** an Administrator,  
**I want** to assign (or update) the internal role(s) of a given user,  
**So that** they can access only the features appropriate to their responsibilities.  

### Acceptance Criteria

* ***AC01***  Users are identified by IAM-provided attributes (`userId`, `email`, `name`).  
* ***AC02***  When authorizing a user for the first time, a unique activation link must be sent to their email.  
* ***AC03***  By default, new users are set to a *deactivated* status until the Administrator explicitly assigns a role.  
* ***AC04***  Internal roles determine access level (e.g., Port Authority Officer, Shipping Agent Representative, Logistics Operator, System Administrator).  
* ***AC05***  Role assignments and updates must be traceable and auditable.  

### Dependencies

* **US 3.2.1 – Authenticate using IAM provider** (creates the link between IAM and system user records).  
* **US 3.2.2 – Load internal authorization role after authentication** (consumes the role defined here).  
* **US 3.2.4 – Restrict access to actions/features based on role** (depends on assigned roles).  
* **US 3.2.6 – User first access activation link** (utilizes activation and role data set here).  

---

## 3. Analysis

In the scope of US 3.2.5, the system must manage **User → Role** associations stored internally while the authentication remains external.  
After a user authenticates through the IAM, the back-end retrieves their internal record and determines permissions based on the assigned role.  

The main entities are:  

* **UserAccount** (identified by IAM `userId` and `email`)  
* **Role** (value object or aggregate defining authorization scope)  
* **UserRoleAssignment** (aggregate root linking user ↔ role ↔ audit metadata)  

The `UserRoleAssignment` captures audit information such as the administrator responsible, timestamps, and activation state.  

![Domain Model – User and Role Aggregate](../../global_artifacts/analysis/images/3.2.5_user_role_model.svg)  

---

## 4. Design

### Level 1 – Process View

This functionality allows the Administrator to search users, assign new roles, or update existing ones.  
The process starts when the Administrator accesses the **User Management** interface and selects a target user.  
After filling the role assignment form, the UI sends the update request to the API.  
The back-end validates the user identity, checks role existence, updates the mapping, and records an audit entry.  
A confirmation message is then displayed on the UI.  

![Level 1 – Process View US 3.2.5](images/level1_process_view_us3.2.5.svg)  

---

### Level 2 – Process View

Detailed interaction sequence (UI ↔ Back-end):  

1. Administrator opens **User Management** UI.  
2. UI loads list of existing users (`GET /api/User`).  
3. Administrator selects a user → UI retrieves current role (`GET /api/User/{userId}/role`).  
4. Administrator assigns or updates a role → UI submits  
    `PUT /api/User/{userId}/role` with payload:  

```json
{
  "role": "PortAuthorityOfficer",
  "activatedBy": "admin@port.pt"
}
```  

5. Back-end validates: user exists, role exists, administrator is authorized.  
6. On success, system updates mapping, logs audit event, returns `200 OK`.  
7. UI displays success; on errors (e.g., invalid role) shows 400/404 messages.  

**Postconditions**  

* Role assignment is stored and becomes effective immediately.  
* Audit record created (timestamp, admin id, old/new roles).  

![Level 2 – Process View US 3.2.5](images/level2_process_view_us3.2.5.svg)  

---

### Level 3 – Process View

Internal component responsibilities:  

1. UI sends HTTP request → `UserController`.  
2. `UserController` handles model binding and calls `UserService.AssignRoleAsync(userId, roleName)`.  
3. `UserService` validates business rules (no duplicate roles, valid transitions, active user).  
4. If valid, service fetches `Role` via `RoleRepository.GetByName(roleName)` and updates `UserRoleAssignment`.  
5. Changes persisted via `UserRepository.Update(user)`.  
6. Audit entry created through `AuditService.LogRoleChange`.  
7. Response mapped to DTO and returned (200 OK or 400/404).  

**Postconditions**  

* Database reflects the new role assignment.  
* Audit trail entry exists for each change.  

![Level 3 – Process View US 3.2.5](images/level3_process_view_us3.2.5.svg)  

---

### Level 4 – Process View

Runtime/deployment considerations:  

* **WebAPI** (ASP.NET Core) hosts `UserController`, `RoleController`.  
* **Application** layer contains `UserService`, `RoleService`, `AuditService`.  
* **DataModel** uses EF Core with `User`, `Role`, `UserRoleAssignment`, `AuditLog` tables.  
* Security: HTTPS required; JWT/OAuth2 tokens validated via middleware.  
* Audit data stored in separate table for traceability; backups included in BC strategy.  

![Level 4 – Process View US 3.2.5](images/level4_process_view_us3.2.5.svg)  

---

## 5. Implementation

Implementation follows the same layered pattern (Domain / Application / DataModel / WebApi):  

* **Application Layer**  
    * `UserService` → assign/update roles, validate rules.  
    * `AuditService` → record admin and timestamp of each change.  

* **DTOs**  
    * `UserRoleDTO` (`userId`, `email`, `roleName`, `activatedBy`, `timestamp`).  

* **API Layer**  
    * `PUT /api/User/{userId}/role` → assign/update role.  
    * `GET /api/User/{userId}/role` → retrieve current role.  

* **Repository Layer**  
    * `UserRepository` handles role assignments via EF Core.  
    * `RoleRepository` ensures role exists before assignment.  

* **Configuration**  
    * Registered in `Program.cs`:  
        ```csharp
        services.AddScoped<IUserService, UserService>();
        services.AddScoped<IRoleService, RoleService>();
        services.AddScoped<IAuditService, AuditService>();
        ```  
    * Audit logs enabled through middleware interceptor.  

* **Validation and Errors**  
    * 400 Bad Request – invalid role or inactive user.  
    * 404 Not Found – user not registered in system.  
    * 409 Conflict – role already assigned.  
    * 500 – unexpected error (logged).  

---

## 6. Integration / Demonstration

1. Authenticate via IAM (login redirect).  
2. Access Admin Dashboard → **User Management**.  
3. Search for a user → assign role.  
4. Submit form → role stored and activation email sent.  
5. User logs in → system loads role (US 3.2.2) and renders authorized menus (US 3.1.3).  

**Example payload (POST / PUT)**  

```json
{
  "userId": "a1b2c3d4",
  "email": "operator@port.pt",
  "roleName": "LogisticsOperator",
  "activatedBy": "admin@port.pt"
}
```  

**Expected Response** → `200 OK` and audit entry created.  

---

## 7. Observations

* Implements the internal authorization foundation for the system.  
* Follows security best practices (least privilege and auditing).  
* Relies on IAM integration for identity and JWT/OAuth2 middleware for session validation.  
* Ensures traceability for all administrative changes – a GDPR and security requirement.  
* Future extensions: support for multi-role users and attribute-based access control (ABAC).  
