# US 3.2.5

## 1. Context

The purpose of this task is to enable **Administrators** to assign or update internal authorization roles for users authenticated via the external IAM provider.  
This ensures that each user can only access features appropriate to their responsibilities and reinforces the system's role-based access control (RBAC) model.  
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
* ***AC03***  By default, new users are set to a "deactivated" status until the Administrator explicitly assigns a role.  
* ***AC04***  Internal roles determine system access level (e.g., Admin, PortAuthority, LogisticsOperator, ShippingAgentRepresentative).  
* ***AC05***  Role assignments and updates must be traceable and auditable.  

### Dependencies

* **US 3.2.1 – Authenticate using IAM provider** (creates the link between IAM identity and internal system user).  
* **US 3.2.2 – Load internal authorization role after authentication** (consumes the role assigned here).  
* **US 3.2.3 – Maintain secure session** (ensures session validity for role-based access).  
* **US 3.2.4 – Restrict access to actions/features based on role** (depends on assigned roles).  
* **US 3.2.6 – User first access activation link** (utilizes activation status and role data set here).  

---

## 3. Analysis

This user story manages the **authorization layer** of the system by allowing administrators to control user access through role assignment.  
After a user authenticates through the IAM (US 3.2.1), the system retrieves their internal record and determines permissions based on the assigned role.  

Key concerns include:  

* **User Identification**: Linking IAM identity (email, userId) to internal user records.  
* **Role Assignment**: Associating users with specific roles that grant access to features.  
* **Activation Status**: New users remain inactive until explicitly activated by an administrator.  
* **Activation Link**: First-time activation generates a unique link sent to the user's email.  
* **Audit Trail**: All role assignments and changes must be logged with timestamp and admin identity.  

The main domain entities are:  

* **User** – aggregate root containing IAM identity data (`userId`, `email`, `name`), role assignment, and activation status.  
* **Role** – value object defining authorization scope (Admin, PortAuthority, LogisticsOperator, ShippingAgentRepresentative, Guest).  
* **ActivationToken** – unique token generated for first-time user activation.  
* **UserRoleAssignment** – audit record capturing who assigned the role, when, and previous/new values.  


---

## 4. Design

### Level 1 – Process View

This functionality allows administrators to manage user permissions by assigning roles to users identified through IAM authentication.  
The process starts when an administrator accesses the **User Management** interface in the admin panel.  

Process steps:  

1. Administrator authenticates and navigates to User Management.  
2. System displays list of users (authenticated via IAM but potentially not yet assigned roles).  
3. Administrator selects a user and assigns/updates their role.  
4. System validates the role, updates the user record, generates activation link if first-time, and logs the change.  
5. If first activation, system sends email with activation link.  
6. User can now authenticate and access features according to their assigned role.  


---

### Level 2 – Process View

Detailed interaction flows:

**List Users Flow**  
1. Admin clicks "User Management" in admin panel.  
2. Frontend calls `GET /api/user` or `GET /api/user?status=all`.  
3. Backend retrieves all users (from User repository).  
4. Returns list with userId, email, name, current role, activation status.  
5. Frontend displays user table.  

**Assign Role Flow (First Time)**  
1. Admin selects user from list → clicks "Assign Role".  
2. Frontend displays role selection form (Admin, PortAuthority, LogisticsOperator, ShippingAgentRepresentative).  
3. Admin selects role → submits form.  
4. Frontend calls `POST /api/user/{userId}/role` with payload:  
   ```json
   {
     "role": "PortAuthority",
     "adminEmail": "admin@system.com"
   }
   ```  
5. Backend validates:  
   - User exists  
   - Role is valid  
   - Admin has permission  
   - User is not already active  
6. Backend generates unique activation token.  
7. Backend updates user: `role = PortAuthority`, `status = Inactive`, `activationToken = <generated>`.  
8. Backend creates audit log entry.  
9. Backend triggers email service to send activation link: `https://system.com/activate?token=<generated>`.  
10. Backend returns `200 OK` with success message.  
11. Frontend displays success notification.  

**Update Role Flow (Already Active)**  
1. Admin selects active user → clicks "Update Role".  
2. Frontend shows current role and new role selector.  
3. Admin changes role → submits.  
4. Frontend calls `PUT /api/user/{userId}/role` with payload:  
   ```json
   {
     "role": "LogisticsOperator",
     "adminEmail": "admin@system.com"
   }
   ```  
5. Backend validates change.  
6. Backend updates user role.  
7. Backend creates audit log entry with old/new role.  
8. Backend returns `200 OK`.  
9. User's next login will load new role (US 3.2.2).  

**View User Role Flow**  
1. Admin clicks user details.  
2. Frontend calls `GET /api/user/{userId}`.  
3. Backend returns user data including current role and activation status.  
4. Frontend displays user profile with role and status.  

**Postconditions**  

* Role assignment is stored and becomes effective on next user login.  
* Audit record created with timestamp, admin identity, and role change details.  
* Activation email sent for first-time role assignments.  
* User status updated accordingly.  

---

### Level 3 – Process View

Internal components and implementation details:

**Frontend Components**  

1. **AdminUserManagement Component** (`admin-user-management.component.ts`)  
   - Lists all users from the system.  
   - Displays user email, name, current role, activation status.  
   - Provides actions: "Assign Role", "Update Role", "View Details".  

2. **AssignRoleDialog Component** (`assign-role-dialog.component.ts`)  
   - Modal/dialog for role selection.  
   - Dropdown with available roles (Admin, PortAuthority, LogisticsOperator, ShippingAgentRepresentative).  
   - Submit button triggers API call.  

3. **UserService** (`user.service.ts`)  
   - Methods: `getUsers()`, `getUserById(userId)`, `assignRole(userId, role)`, `updateRole(userId, role)`.  
   - Handles HTTP requests to backend user API.  

**Backend Components**  

1. **UserController** (`src/WebApi/Api/routes/UserController.cs`)  
   - `GET /api/user` → list all users.  
   - `GET /api/user/{userId}` → get user details.  
   - `POST /api/user/{userId}/role` → assign role (first time).  
   - `PUT /api/user/{userId}/role` → update existing role.  
   - Validates admin permissions via `[Authorize(Roles = "Admin")]` attribute.  

2. **UserService** (`src/Application/Services/UserService.cs`)  
   - `GetUsersAsync()` → retrieves all users from repository.  
   - `GetUserByIdAsync(userId)` → retrieves specific user.  
   - `AssignRoleAsync(userId, role, adminEmail)` → business logic for first-time assignment:  
     * Validates role exists  
     * Generates activation token  
     * Updates user record  
     * Triggers email service  
     * Creates audit log  
   - `UpdateRoleAsync(userId, role, adminEmail)` → business logic for role updates:  
     * Validates user is active  
     * Updates role  
     * Creates audit log  

3. **UserRepository** (`src/DataModel/Repository/UserRepository.cs`)  
   - `GetAllAsync()` → fetches all users from database.  
   - `GetByUserIdAsync(userId)` → fetches user by IAM userId.  
   - `GetByEmailAsync(email)` → fetches user by email.  
   - `UpdateAsync(user)` → persists user changes.  

4. **EmailService** (`src/Application/Services/EmailService.cs`)  
   - `SendActivationEmailAsync(email, activationToken)` → composes and sends activation email.  
   - Email template includes activation link with token.  

5. **AuditService** (`src/Application/Services/AuditService.cs`)  
   - `LogRoleAssignmentAsync(userId, role, adminEmail, timestamp)` → creates audit entry.  
   - `LogRoleUpdateAsync(userId, oldRole, newRole, adminEmail, timestamp)` → logs role changes.  

**Domain Models**  

```csharp
// User aggregate root
public class User {
    public string UserId { get; set; } // IAM userId
    public string Email { get; set; }
    public string Name { get; set; }
    public Role Role { get; set; } // Admin, PortAuthority, etc.
    public Status Status { get; set; } // Active, Inactive
    public string? ActivationToken { get; set; }
    public DateTime? ActivatedAt { get; set; }
}

// Role value object (enum)
public enum Role {
    Admin,
    PortAuthority,
    LogisticsOperator,
    ShippingAgentRepresentative,
    Guest
}

// Status value object (enum)
public enum Status {
    Active,
    Inactive
}

// Audit log
public class UserRoleAudit {
    public Guid Id { get; set; }
    public string UserId { get; set; }
    public string AdminEmail { get; set; }
    public Role? OldRole { get; set; }
    public Role NewRole { get; set; }
    public DateTime Timestamp { get; set; }
}
```

**Postconditions**  

* User role stored in database.  
* Activation token generated and stored for first-time assignments.  
* Email sent with activation link.  
* Audit trail entry created.  
* User can authenticate and role is loaded (US 3.2.2).  

---

### Level 4 – Process View

Runtime/deployment considerations:

* **Frontend (Angular SPA)**  
  - Admin panel accessible only to users with Admin role (route guard).  
  - Components: `AdminUserManagementComponent`, `AssignRoleDialogComponent`.  
  - Services: `UserService` for API communication.  
  - Routes: `/admin/users`, `/admin/users/:id`.  

* **Backend (ASP.NET Core WebAPI)**  
  - Controller: `UserController` with admin authorization.  
  - Service layer: `UserService`, `EmailService`, `AuditService`.  
  - Repository layer: `UserRepository` using EF Core.  
  - Database tables: `Users`, `UserRoleAudits`.  

* **Security**  
  - Admin endpoints protected with `[Authorize(Roles = "Admin")]`.  
  - Activation tokens are cryptographically secure (GUID or JWT).  
  - Activation links expire after configured time (e.g., 24 hours).  
  - HTTPS required for all communication.  

* **Email Service**  
  - Uses SMTP or cloud email service (SendGrid, AWS SES).  
  - Configuration in `appsettings.json`:  
    ```json
    {
      "Email": {
        "SmtpServer": "smtp.gmail.com",
        "Port": 587,
        "From": "noreply@system.com",
        "Username": "...",
        "Password": "..."
      }
    }
    ```  
  - Activation email template includes:  
    * Welcome message  
    * Assigned role information  
    * Activation link: `https://system.com/activate?token={token}`  
    * Link expiration notice  

* **Audit Trail**  
  - All role assignments and updates logged in `UserRoleAudits` table.  
  - Includes: userId, adminEmail, oldRole, newRole, timestamp.  
  - Audit logs retained according to compliance requirements (e.g., GDPR).  
  - Admin dashboard can display audit history.

![Level 4 – Process View US 3.2.5](images/level4_process_view_us3.2.5.svg)

---

## 5. Implementation

The implementation follows the layered architecture pattern (Domain / Application / DataModel / WebApi / Frontend):

**Error Handling**  
- 400 Bad Request – invalid role name or missing required fields.  
- 404 Not Found – user does not exist in the system.  
- 409 Conflict – user already has a role (should use update endpoint).  
- 401 Unauthorized – admin not authenticated.  
- 403 Forbidden – user does not have admin role.  
- 500 Internal Server Error – unexpected error (logged for debugging).  

---

## 6. Integration / Demonstration

**End-to-End Flow:**

1. **User Authenticates via IAM (US 3.2.1)**  
   - User logs in with Google → system creates user record with Guest role and Inactive status.  

2. **Administrator Assigns Role**  
   - Admin logs in → navigates to `/admin/users`.  
   - Admin sees list of users including new user with Guest role.  
   - Admin clicks "Assign Role" for the user.  
   - Admin selects "PortAuthority" from dropdown → clicks "Submit".  

3. **Backend Processing**  
   ```bash
   POST /api/user/a1b2c3d4/role
   Body: { "role": "PortAuthority", "adminEmail": "admin@system.com" }
   
   Response: 200 OK
   {
     "message": "Role assigned successfully. Activation email sent.",
     "activationToken": "8f3d2a1b-c4e5-6789-0abc-def123456789"
   }
   ```

4. **User Receives Email (Can be changed)**  
   ```
   Subject: Activate Your Account
   
   Welcome to the System!
   
   Your account has been created and you have been assigned the role: Port Authority.
   
   Please click the link below to activate your account:
   https://system.com/activate?token=8f3d2a1b-c4e5-6789-0abc-def123456789
   
   This link will expire in 24 hours.
   ```

5. **User Activates Account (US 3.2.6)**  
   - User clicks activation link.  
   - System validates token → sets user status to Active.  
   - User can now log in.  

6. **User Logs In with Full Access**  
   - User authenticates → system loads PortAuthority role (US 3.2.2).  
   - Session maintained (US 3.2.3).  
   - UI shows menus appropriate for PortAuthority role (US 3.1.3).  
   - User can only access PortAuthority features (US 3.2.4).  

**Update Role Scenario:**

1. Admin navigates to user who already has LogisticsOperator role.  
2. Admin clicks "Update Role" → selects "Admin".  
3. System updates role without sending activation email (user already active).  
4. User's next login will load new Admin role.  

**Testing Examples:**

```typescript
// Frontend test
it('should assign role to user', async () => {
    const userId = 'user123';
    const role = 'PortAuthority';
    
    await userService.assignRole(userId, role);
    
    const req = httpMock.expectOne(`/api/user/${userId}/role`);
    expect(req.request.method).toBe('POST');
    expect(req.request.body.role).toBe(role);
    req.flush({ message: 'Success' });
});
```

```csharp
// Backend test
[Fact]
public async Task AssignRole_NewUser_SendsActivationEmail()
{
    var userId = "user123";
    var role = "PortAuthority";
    var adminEmail = "admin@system.com";
    
    var result = await _userService.AssignRoleAsync(userId, role, adminEmail);
    
    Assert.Equal(AuthResultStatus.Ok, result.Status);
    _emailServiceMock.Verify(x => 
        x.SendActivationEmailAsync(It.IsAny<string>(), It.IsAny<string>()), 
        Times.Once);
}
```

---

## 7. Observations

* **Security**: Only administrators can assign/update roles; endpoints protected with `[Authorize(Roles = "Admin")]`.  
* **Audit Trail**: All role changes are logged with admin email, timestamp, and old/new role values for compliance and traceability.  
* **Activation Flow**: New users cannot access the system until they activate via email link, ensuring valid email addresses.  
* **User Experience**: Clear notifications for admins when role assignment succeeds; users receive welcoming email with clear instructions.  
* **Architecture Alignment**: Follows existing patterns (layered architecture, repository pattern, DTO mapping) for consistency.  
* **Integration**: Works seamlessly with IAM authentication (US 3.2.1), role loading (US 3.2.2), session management (US 3.2.3), and access control (US 3.2.4).  
* **Scalability**: Audit logs can grow large; consider archiving strategy or separate audit database for long-term compliance.  
* **Future Enhancements**:  
  - Support for multiple roles per user (e.g., user can be both PortAuthority and LogisticsOperator).  
  - Role templates with predefined permission sets.  
  - Self-service role request workflow (user requests role → admin approves).  
  - Temporary role assignments with expiration dates.  
  - Bulk role assignment for onboarding multiple users.  
* **Testing**: Comprehensive unit tests for UserService; integration tests for API endpoints; E2E tests for admin UI workflow.  
* **Email Configuration**: Ensure SMTP credentials are stored securely (Azure Key Vault, AWS Secrets Manager, or environment variables).  
* **Dependencies**: Requires email service configuration and activation link endpoint (US 3.2.6) to be fully functional.

