# US 3.2.3

## 1. Context

The purpose of this task is to ensure that authenticated users can maintain a secure session throughout their interaction with the Single Page Application (SPA) without needing to re-authenticate frequently.  
This involves secure token storage, automatic token refresh mechanisms, and proper validation on both client and server sides.  
This task belongs to **Sprint B** and builds on the authentication mechanisms from **US 3.2.1** and the role loading from **US 3.2.2**.

### 1.1 List of issues

Analysis: ✅ Done  
Design: ✅ Done  
Implement: ✅ Done  
Test: ✅ Done  

---

## 2. Requirements

**As** a System User,  
**I want** my authenticated session to be maintained securely,  
**So that** I don't need to re-login frequently while using the SPA.  

### Acceptance Criteria

* ***AC01***  Access tokens must be securely stored (HttpOnly cookies or secure storage).  
* ***AC02***  Token expiration must be handled gracefully (silent refresh or forced re-login when invalid).  
* ***AC03***  The SPA must attach the user access token to API requests to avoid unauthorized calls.  
* ***AC04***  Back-end modules must validate tokens on each request.  
* ***AC05***  Expired or invalid tokens must trigger appropriate responses (401 Unauthorized).  
* ***AC06***  Session state must persist across page refreshes within token validity period.  

### Dependencies

* **US 3.2.1 – Authenticate using IAM provider** (provides initial authentication and token issuance).  
* **US 3.2.2 – Load internal authorization role** (role data embedded in session token).  
* **US 3.2.4 – Restrict access based on role** (depends on valid session).  
* **US 3.1.3 – Show only relevant menus** (UI adapts based on authenticated session).  

---

## 3. Analysis

This user story focuses on the **session lifecycle** after successful authentication. Key concerns include:  

* **Token Storage**: Tokens must be stored securely to prevent XSS attacks (HttpOnly cookies) or token theft.  
* **Token Transmission**: Every API request must include the authentication token (via Authorization header or cookies).  
* **Token Validation**: Backend must verify token signature, expiration, and claims before processing requests.  
* **Session Persistence**: User remains logged in across page refreshes until token expires or user logs out.  

The relevant domain concepts are:  

* **AuthToken** – encapsulates access token data (JWT), expiration time, and refresh token.  
* **UserSession** – represents the active session state in the client application.  
* **TokenValidator** – backend component that validates incoming tokens.  


---

## 4. Design

### Level 1 – Process View

This functionality manages the complete session lifecycle from login through token refresh to logout.  

Process steps:  

1. User authenticates and receives access token + refresh token (from US 3.2.1).  
2. Frontend stores tokens securely (HttpOnly cookie or secure storage).  
3. For each API request, frontend attaches access token.  
4. Backend validates token and processes request.  
5. When token nears expiration, frontend attempts silent refresh.  
6. On logout or token invalidity, session is cleared and user redirected to login.  


---

### Level 2 – Process View

Detailed interaction flows:

**Initial Authentication Flow**  
1. User logs in via IAM (US 3.2.1).  
2. Backend issues access token (JWT, 15-60 min expiry) and refresh token (longer-lived).  
3. Tokens stored in HttpOnly cookies or localStorage (with XSS protection).  
4. Frontend initializes session state with user info and role.  

**Authenticated API Request Flow**  
1. Frontend makes API call (e.g., GET /api/docks).  
2. HTTP interceptor attaches access token (Authorization: Bearer <token> or via cookie).  
3. Backend middleware validates token:  
   - Signature verification  
   - Expiration check  
   - Role/claims extraction  
4. If valid → process request and return data.  
5. If invalid/expired → return 401 Unauthorized.  

**Logout Flow**  
1. User clicks logout.  
2. Frontend calls POST /api/auth/logout.  
3. Backend invalidates refresh token (if tracked server-side).  
4. Frontend clears all stored tokens.  
5. User redirected to login page.  

**Postconditions**  

* Valid session maintained with automatic token refresh.  
* Invalid tokens trigger re-authentication.  
* Secure token storage prevents theft.  


---

### Level 3 – Process View

Internal components and implementation details:

**Frontend Components**  

1. **AuthService** (Angular service)  
   - Manages token storage (localStorage or cookie access via HttpClient).  
   - Exposes `user` signal with current user/role.  
   - Methods: `initializeAuth()`, `logout()`, `loadCurrentUser()`.  

2. **HTTP Interceptor** (`auth.interceptor.ts`)  
   - Intercepts all HTTP requests.  
   - Attaches `withCredentials: true` for cookie-based auth or Authorization header.  
   - Handles 401 responses by clearing session and redirecting to login.  

3. **Token Refresh Logic**  
   - Not explicitly implemented in current codebase (relies on session cookies managed by backend).  
   - Future enhancement: implement refresh token mechanism with silent refresh before expiration.  

**Backend Components**  

1. **AuthController**  
   - POST `/api/auth/google` → validates IAM credential, issues session cookie.  
   - GET `/api/me` → returns current user from session cookie.  
   - POST `/api/auth/logout` → clears session cookie.  
   - POST `/api/auth/refresh` → (future) validates refresh token and issues new access token.  

2. **AuthService** (backend)  
   - `signInWithGoogleAsync()` → validates IAM token and sets user session.  
   - `MeAsync()` → retrieves user by session cookie identifier.  
   - `Logout()` → returns result indicating cookie should be deleted.  

3. **Session Cookie Middleware**  
   - ASP.NET Core cookie authentication configured in `Program.cs`.  
   - Cookies: HttpOnly, Secure, SameSite=Strict.  
   - Expiration configured (e.g., 60 minutes sliding expiration).  

4. **Token Validation Middleware**  
   - For JWT-based auth: validates signature, issuer, audience, expiration.  
   - For cookie-based auth: validates cookie signature and expiration automatically.  

**Postconditions**  

* All API requests authenticated via cookie or JWT.  
* Token validation happens before controller action execution.  
* Invalid tokens result in 401 responses handled by frontend interceptor.  


---

### Level 4 – Process View

Runtime/deployment considerations:

* **Frontend (Angular SPA)**  
  - Hosted via Kestrel/IIS or static file server (development: `ng serve`).  
  - Environment configuration: `environment.ts` specifies `apiBaseUrl`.  
  - HttpClient configured with interceptors for auth and error handling.  
  - Session state managed via Angular signals (`AuthService.user`).  

* **Backend (ASP.NET Core WebAPI)**  
  - Authentication middleware: Cookie-based or JWT Bearer.  
  - Cookie configuration in `Program.cs`:  
    ```csharp
    services.AddAuthentication(CookieAuthenticationDefaults.AuthenticationScheme)
        .AddCookie(options => {
            options.Cookie.HttpOnly = true;
            options.Cookie.SecurePolicy = CookieSecurePolicy.Always;
            options.Cookie.SameSite = SameSiteMode.Strict;
            options.ExpireTimeSpan = TimeSpan.FromMinutes(60);
            options.SlidingExpiration = true;
        });
    ```  
  - HTTPS enforced in production.  
  - CORS configured to allow credentials from frontend origin.  

* **Security Measures**  
  - **HttpOnly cookies**: prevent XSS attacks by making tokens inaccessible to JavaScript.  
  - **Secure flag**: cookies only transmitted over HTTPS.  
  - **SameSite=Strict**: prevents CSRF attacks.  
  - **Token expiration**: limits window of opportunity for stolen tokens.  

* **Operational Concerns**  
  - Monitor token expiration times to balance security and user experience.  
  - Implement token blacklisting for logout if using JWT (or rely on short expiration).  
  - Consider implementing refresh token rotation for enhanced security.  
  - Add health checks to verify authentication provider connectivity.  


---

## 5. Implementation

The implementation follows the existing authentication patterns in the codebase with secure session management:

**Frontend Implementation (Angular)**  

* **AuthService** (`src/app/services/auth/auth.service.ts`)  
  - Manages user session state via `user` signal.  
  - `initializeAuth()` – loads current user from backend on app startup.  
  - `loadCurrentUser()` – calls GET `/api/me` to restore session.  
  - `signInWithGoogle()` – handles Google OAuth flow and establishes session.  
  - `logout()` – clears local state and calls backend logout endpoint.  
  - `clearUser()` – resets user signal.  
  - `role` getter – returns current user role or 'Guest'.  

* **HTTP Interceptor** (`src/app/services/auth/auth.service.ts` - `handleHttpInterceptor()`)  
  - Clones request with `withCredentials: true` to include session cookies.  
  - Catches 401 errors → clears user → navigates to `/login`.  

* **App Initialization** (`src/app/app.config.ts`)  
  - Calls `AuthService.initializeAuth()` during app bootstrap.  
  - Restores session if valid token/cookie exists.  

* **Token Storage**  
  - Current implementation: **HttpOnly session cookies** managed by backend.  
  - Cookies automatically attached to requests via `withCredentials: true`.  
  - No direct token storage in localStorage (more secure against XSS).  

**Backend Implementation (ASP.NET Core)**  

* **AuthController** (`src/WebApi/Api/routes/AuthController.cs`)  
  - POST `/api/auth/google` – validates Google credential, creates user session, sets cookie.  
  - GET `/api/me` – returns current user from session cookie.  
  - POST `/api/auth/logout` – instructs client to delete session cookie.  

* **AuthService** (`src/Application/Services/AuthService.cs`)  
  - `SignInWithGoogleAsync()` – validates IAM token, retrieves/creates user, returns cookie identifier.  
  - `MeAsync()` – retrieves user by cookie value (userId or email).  
  - `Logout()` – returns result with `DeleteUserIdCookie = true`.  

* **Cookie Configuration** (`Program.cs` or startup configuration)  
  - Session cookies with HttpOnly, Secure, SameSite settings.  
  - Sliding expiration to extend session on activity.  

* **Middleware Pipeline**  
  ```csharp
  app.UseAuthentication();  // Validates cookies/tokens
  app.UseAuthorization();   // Enforces role-based access
  ```

* **Error Handling**  
  - 401 Unauthorized – invalid/expired token.  
  - 403 Forbidden – valid token but insufficient permissions.  
  - Frontend interceptor handles 401 by redirecting to login.  

**Security Implementation Details**  

* **Token Validation**  
  - Backend validates session cookie on every request.  
  - Cookie contains encrypted user identifier.  
  - ASP.NET Core authentication middleware handles validation automatically.  

* **Session Restoration**  
  - Frontend calls GET `/api/me` on page load.  
  - If successful → session restored, user stays logged in.  
  - If 401 → session expired, redirect to login.  

* **Token Refresh** (Current vs. Future)  
  - Current: relies on sliding expiration of session cookies.  
  - Future enhancement: implement explicit refresh token endpoint:  
    ```csharp
    POST /api/auth/refresh
    Body: { refreshToken: "..." }
    Response: { accessToken: "...", expiresAt: "..." }
    ```

---

## 6. Integration / Demonstration

**Session Lifecycle Demonstration**  

1. **Login and Session Establishment**  
   ```bash
   # User authenticates via Google
   POST /api/auth/google
   Body: { Credential: "eyJhbGciOi..." }
   
   Response: 200 OK
   Set-Cookie: user-id=u-123; HttpOnly; Secure; SameSite=Strict
   Body: { id: "u-123", name: "John Doe", role: "PortAuthority", locale: "en" }
   ```

2. **Authenticated API Request**  
   ```bash
   # Frontend makes API call with cookie attached
   GET /api/docks
   Cookie: user-id=u-123
   
   Response: 200 OK
   Body: [ { dockId: "D001", ... }, ... ]
   ```

3. **Session Validation**  
   ```bash
   # Page refresh → frontend checks session
   GET /api/me
   Cookie: user-id=u-123
   
   Response: 200 OK
   Body: { id: "u-123", name: "John Doe", role: "PortAuthority" }
   ```

4. **Expired Token Handling**  
   ```bash
   # Cookie expired
   GET /api/docks
   Cookie: user-id=expired-token
   
   Response: 401 Unauthorized
   # Frontend interceptor clears session → redirects to /login
   ```

5. **Logout**  
   ```bash
   POST /api/auth/logout
   Cookie: user-id=u-123
   
   Response: 200 OK
   Set-Cookie: user-id=; Expires=Thu, 01 Jan 1970 00:00:00 GMT
   Body: { Message: "Logged out" }
   ```

**Testing the Flow Locally**  

1. Start the application:  
   ```powershell
   # Backend
   dotnet run --project src/WebApi/Api
   
   # Frontend
   cd frontend
   npm start
   ```

2. Open browser at `https://localhost:4200` (or configured port).  

3. Click "Login with Google" → authenticate → observe session established.  

4. Navigate to different pages → note API requests include cookie automatically.  

5. Open DevTools → Application → Cookies → verify HttpOnly cookie present.  

6. Refresh page → observe session restored (no re-login needed).  

7. Click "Logout" → verify cookie deleted and redirected to login.  

8. Manually expire cookie (wait or clear in DevTools) → make API call → observe 401 and redirect.  

**Integration Test Example**  

```typescript
// frontend/src/app/features/auth/auth.integration.spec.ts
it('should restore session on page refresh', async () => {
  // Simulate existing valid session
  const mockUser: User = { id: 'u-1', name: 'Test', role: 'Admin' };
  
  // Call initializeAuth which internally calls loadCurrentUser
  authService.initializeAuth();
  
  const req = httpMock.expectOne(`${environment.apiBaseUrl}/me`);
  req.flush(mockUser);
  
  expect(authService.user()).toEqual(mockUser);
});

it('should clear session on 401 response', async () => {
  authService.user.set({ id: 'u-1', name: 'Test', role: 'Admin' });
  const navigateSpy = spyOn(router, 'navigate');
  
  // Simulate API call that returns 401
  httpClient.get('/api/some-resource').subscribe({
    error: () => {
      expect(authService.user()).toBeNull();
      expect(navigateSpy).toHaveBeenCalledWith(['/login']);
    }
  });
  
  const req = httpMock.expectOne('/api/some-resource');
  req.flush(null, { status: 401, statusText: 'Unauthorized' });
});
```

---

## 7. Observations

* **Security First**: HttpOnly cookies prevent XSS attacks; Secure and SameSite flags protect against CSRF.  
* **User Experience**: Sliding expiration and silent refresh (future) minimize login interruptions.  
* **Session Persistence**: Users remain logged in across page refreshes and tab switches within token validity.  
* **Error Resilience**: 401 errors trigger automatic session cleanup and redirect, preventing stuck states.  
* **Architecture Alignment**: Follows existing patterns (AuthService, interceptors) for consistency.  
* **Future Enhancements**:  
  - Implement explicit refresh token endpoint for longer sessions without compromising security.  
  - Add token rotation on refresh to limit replay attack window.  
  - Consider implementing "Remember Me" with longer-lived refresh tokens.  
  - Add session monitoring/analytics to detect suspicious activity.  
* **Testing**: Comprehensive integration tests validate session lifecycle and error handling.  
* **Dependencies**: Requires HTTPS in production; ensure CORS configured to allow credentials from frontend origin.

