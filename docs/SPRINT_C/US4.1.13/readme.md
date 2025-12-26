# US 4.1.13 – Manage Incidents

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

**As** a Logistics Operator,  
**I want** to record and manage incidents that affect the execution of port operations,  
**So that** delays and operational disruptions can be accurately tracked, scoped, and analyzed.

### Acceptance Criteria

* ***AC01***  CRUD operations for incidents must be available via the REST API.
* ***AC02***  The SPA must allow:
* * Filtering and listing incidents by vessel, date range, severity, or status (active/resolved).
* * Quickly associating or detaching affected VVEs.  
* * Highlighting active incidents that are currently impacting operations.
* ***AC03***  Each incident record must include: a unique generated ID, a reference to its Incident Type,  start and end timestamps (allowing ongoing incidents to be marked as active), a severity level (e.g., minor, major, critical), a free-text description, a responsible user (the creator).
* ***AC04***  An incident may affect: (i) all ongoing VVEs; (ii) specific VVEs (manually selected); or (iii) upcoming VVEs (planned for later execution on the same day or period).
* ***AC05***  When an incident is marked as resolved (i.e., end time is set), its duration must be computed automatically.


### Dependencies

* **US 4.1.12 – Manage Incident Types** 
* **US 4.1.7 – Create VVE Record**

---

### Client Clarifications

> **[US 4.1.13](https://moodle.isep.ipp.pt/mod/forum/discuss.php?d=2469)**
>
> The client explains that "upcoming VVEs" refers to VVEs that are created (e.g., via US 4.1.7) while an incident is already ongoing. Ideally, the system should prompt the user upon the creation of a new VVE to ask if it is affected by the ongoing incident. If not, the operator must be able to manually add or remove the created VVE from the list of VVEs affected by the incident later.

> **[Incident and Incident Type](https://moodle.isep.ipp.pt/mod/forum/discuss.php?d=2287)**
> 
> The client clarifies that the severity classification defined in the Incident Type acts as a predefined value. However, the system must allow this severity to be adjusted in specific Incident Records by the responsible user to reflect the real, contextualised impact of a particular occurrence.


---

## 3. Analysis

![Incidents Domain Model](../../global_artifacts/analysis/images/1.13_incident_type.svg)

## 4. Design

### Level 1 – Process View

![Level 1 - Process View US4.1.12](images/level1_process_view_us4.1.12.svg)

### Level 2 – Process View

![Level 2 - Process View US4.1.12](images/level2_process_view_us4.1.12.svg)

### Level 3 – Process View Frontend

![Level 3 - Frontend](images/level3_process_view_us4.1.12_frontend.svg)

### Level 3 – Process View Backend


![Level 3 Backend](images/level3_process_view_us4.1.12_backend.svg)

### Level 4 – Process View Frontend


![Level 4 Frontend](images/level4_process_view_us4.1.12_frontend.svg)

### Level 4 – Process View Backend


![Level 4 Backend](images/level4_process_view_us4.1.12_backend.svg)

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

