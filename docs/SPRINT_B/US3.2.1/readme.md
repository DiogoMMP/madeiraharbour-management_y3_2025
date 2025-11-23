# US 3.2.1

## 1. Context

The purpose of this task is to enable users to authenticate into the system using an external **Identity and Access Management (IAM)** provider — specifically, **Google Identity Platform** — instead of local credentials.  
This approach ensures centralized authentication, improved security, and seamless integration with institutional identity services.  
This task belongs to **Sprint B** and serves as the foundation for all subsequent user stories related to authorization (US 3.2.2–3.2.6).

### 1.1 List of issues

Analysis: ✅ Done  
Design: ✅ Done  
Implement: ✅ Done  
Test: ✅ Done  

---

## 2. Requirements

**As** a Non-Authenticated System User,  
**I want** to authenticate using the external IAM provider,  
**So that** I can securely access the system without requiring a separate account.  

### Acceptance Criteria

* ***AC01***  The system must allow authentication via the configured IAM provider (Google).  
* ***AC02***  The IAM provider must issue a valid ID token upon successful login.  
* ***AC03***  The backend must validate this token against the IAM provider’s public keys.  
* ***AC04***  If the token is valid, the user identity (email, name, id) must be extracted.  
* ***AC05***  If the token is invalid or expired, access must be denied with an appropriate message.
* ***AC06***  Logout must be supported, clearing tokens/session data.

### Dependencies

* **US 3.2.2 – Load internal authorization role after authentication** (depends on the identity obtained here).  
* **US 3.2.3 – Maintain secure session** (relies on successful authentication).  
* **US 3.2.4 – Restrict access to actions/features based on role** (requires validated identity).  

---

## 3. Analysis

This user story defines the **authentication entry point** of the entire system.  
Authentication is delegated to an **external IAM provider** (Google), which handles identity verification via OpenID Connect / OAuth 2.0.  
The backend validates the provider-issued token and extracts the verified identity information to be used by subsequent authorization and role management logic.  

Key components involved:

* **IAM Provider (Google)** – issues and signs ID tokens.  
* **Frontend (SPA)** – requests login through IAM and receives the token.  
* **Backend API** – validates token and returns user identity and establishes a secure session.  

---

## 4. Design

### High-level process

1. User opens the SPA and, if not authenticated, is redirected to the SPA's login page.  
2. The SPA initializes the Google Identity SDK and renders the login button / one-tap prompt.  
3. User signs in using Google; Google issues a signed ID token (credential).  
4. The SPA sends the credential to the backend endpoint `POST /api/auth/google`.  
5. The backend validates the ID token using Google libraries (signature, audience).  
6. If validation succeeds, the backend maps or links the external identity to a local user and sets a session cookie (`user-id`) and returns a `User` JSON to the SPA.  

Notes:
* The SPA receives the Google credential (ID token) as part of the GSI callback, but the application **uses a server-side validated session** for subsequent API calls: the backend sets an HttpOnly cookie named `user-id`.  
* The SPA sends API requests with credentials (withCredentials) so the cookie is included.  

### Client-server details

* Frontend initializes Google Identity Services (GSI) and provides the configured client id (`environment.googleClientId`).  
* On credential callback the SPA sends a POST to `POST /api/auth/google` with body `{ "Credential": "<GSI id_token>" }`.  
* Backend endpoint `AuthController.SignInWithGoogle` validates the credential using `GoogleJsonWebSignature.ValidateAsync()` (optionally checking audience against configured `Google:ClientId`).  
* `AuthService.SignInWithGoogleAsync(...)` maps the validated provider identity to an application user (or returns NotFound with a message if the email is unknown).  
* On successful sign-in the backend sets a secure, HttpOnly `user-id` cookie (name: `user-id`) and returns the authenticated `User` object in the response body.  

### Postconditions

* Valid token results in a trusted user identity and a server-side authenticated session (cookie).  
* Invalid or expired tokens return `401 Unauthorized`.  

---

## 5. Implementation

### Application Layer
* `AuthService`  
  * Validates Google ID token payload (payload is received by the controller after Google library validation).  
  * Locates or links external identity to application user via `ExternalIdentityRepository`.  
  * Returns `AuthResult<AuthUserDto>` containing the user payload and an identifier used to set the session cookie.

### API Layer
* `POST /api/auth/google`  
  * Input: JSON containing Google credential: `{ "Credential": "<id_token_jwt>" }`  
  * Behavior: controller validates token, calls `AuthService.SignInWithGoogleAsync`, on success sets HttpOnly cookie `user-id` and returns the user info.  
* `GET /api/me`  
  * Returns the currently authenticated user (reads `user-id` cookie).  
* `POST /api/auth/logout`  
  * Clears the session cookie on the server and returns a message.  
* `POST /api/auth/admin/link-external`  
  * Admin-only endpoint to link external identity to an existing user.  
  * Requires header `X-Admin-Key` matching configured `AdminApiKey` and the caller must be authorized as an Admin role.  

### DTOs
* Request DTO implemented: `GoogleSignInRequestDto` with property `Credential` (string).  
* Response object: frontend expects `User` shape `{ id, name, role, locale? }` — backend returns `UserResponseDto` with these fields (and `IsActive` metadata).  

### Error Handling
* `401 Unauthorized` – invalid or expired token, or inactive user.  
* `404 Not Found` – Google identity does not map to a local user; frontend shows instruction to contact administrator.  
* `409 Conflict` – attempts to link an external identity that is already linked.  
* `500 Internal Server Error` – unexpected validation or server failure.  

---

## 6. Integration / Demonstration

**Flow (concise)**

1. SPA loads `/login` and initializes Google Identity SDK with the configured client id.  
2. User signs in with Google and the SDK provides a credential (ID token) to the SPA.  
3. SPA sends `POST /api/auth/google` with `{ "Credential": "<id_token>" }`.  
4. Backend validates token, links/looks up user, sets HttpOnly `user-id` cookie and returns authenticated `User` in the response.  
5. SPA stores the returned `User` in memory and subsequent API calls use `withCredentials` so the `user-id` cookie authenticates requests.

**Example Request**

```json
{
  "Credential": "eyJhbGciOiJSUzI1NiIs..."
}
```

**Example Success Response (HTTP 200)**

```json
{
  "id": "u-123",
  "name": "João Silva",
  "role": "PortAuthority",
  "locale": "pt"
}
```

**Example Not Found Response (HTTP 404)**

```json
{
  "Message": "No local user found for this email. The account must be created by an administrator.",
  "Email": "user@example.com"
}
```

---

## 7. Observations

* The SPA integrates with Google Identity Services (GSI). The frontend obtains the Google credential (ID token) and forwards it to the backend for validation.  
* The backend validates the token (signature, audience when configured) using `GoogleJsonWebSignature` and then maps the external identity to an application user.  
* The system uses a server-side session implemented with an HttpOnly cookie named `user-id`. The SPA must send API requests with credentials (withCredentials) so the cookie is included.  
* There is no local password storage or local password authentication for Google-authenticated users.  
* If the acceptance criteria intended a bearer JWT access token handed to the SPA for use in Authorization headers, that is not currently implemented — instead the system uses the cookie-based session described above. If a bearer token is required, additional backend work is necessary to issue and sign an access token after validating the Google credential.


### Admin API Key
The `POST /api/auth/admin/link-external` endpoint requires:
* the caller to be authorized as an Admin (role check), and
* a header `X-Admin-Key` with the configured `AdminApiKey` value.

### External Identity Linking
External identities (`Provider`, `ProviderId`) are linked to users during sign-in (when possible) or via the admin API. Each external identity is uniquely associated with a user (unique constraint enforced in DB).

### Database Transactions
Database transactions are used to ensure consistent external identity linking and to avoid race conditions in concurrent sign-in/link scenarios.

---