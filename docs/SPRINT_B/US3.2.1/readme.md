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

### Dependencies

* **US 3.2.2 – Load internal authorization role after authentication** (depends on the identity obtained here).  
* **US 3.2.3 – Maintain secure session** (relies on successful authentication).  
* **US 3.2.4 – Restrict access to actions/features based on role** (requires validated identity).  

---

## 3. Analysis

This user story defines the **authentication entry point** of the entire system.  
Instead of managing users locally, authentication is delegated to an **external IAM provider** (Google), which handles identity verification via OAuth 2.0 / OpenID Connect.  
The backend then validates the token and extracts the verified identity information to be used by subsequent authorization and role management logic.  

Key components involved:

* **IAM Provider (Google)** – issues and signs ID tokens.  
* **Frontend (SPA)** – requests login through IAM and receives the token.  
* **Backend API** – validates token and returns user identity.  

![Domain Model – Authentication Flow](../../global_artifacts/analysis/images/placeholder.svg)

---

## 4. Design

### Level 1 – Process View

This functionality establishes secure user authentication via IAM and returns verified identity data.  

Process steps:

1. User clicks "Login with Google" on the SPA.  
2. IAM provider displays the login prompt.  
3. Upon success, IAM returns an **ID Token** to the SPA.  
4. The SPA sends the token to the backend endpoint `/api/Auth/google-login`.  
5. The backend validates the token using the Google API and extracts user info.  
6. The backend responds with the authenticated user’s email and name.  

![Level 1 – Process View US 3.2.1](../images/placeholder.svg)

---

### Level 2 – Process View

Detailed client-server interactions:

1. The SPA initializes Google Identity SDK and renders the login button.  
2. User authenticates; Google issues a signed `id_token`.  
3. The SPA sends this token to `POST /api/Auth/google-login`.  
4. The backend validates token signature using `GoogleJsonWebSignature.ValidateAsync()`.  
5. On success, the system extracts claims: `email`, `name`, `sub`.  
6. Response includes verified identity data.  
7. Frontend stores user info temporarily (for later role retrieval in US 3.2.2).  

**Postconditions**

* User identity is verified and trusted (email confirmed by Google).  
* No internal session or JWT is yet issued — that occurs in later US.  

![Level 2 – Process View US 3.2.1](../images/placeholder.svg)

---

### Level 3 – Process View

Internal backend responsibilities:

1. `AuthController` receives the Google token from the SPA.  
2. `AuthService` validates the token using the Google API.  
3. If valid, it extracts identity data (email, name, sub).  
4. Returns this information to the frontend for further processing.  

**Postconditions**

* Valid token results in trusted user identity.  
* Invalid tokens result in `401 Unauthorized`.  

![Level 3 – Process View US 3.2.1](../images/placeholder.svg)

---

### Level 4 – Process View

Deployment and runtime notes:

* **Frontend (Angular SPA)** uses Google Identity SDK to initiate authentication.  
* **Backend (ASP.NET Core)** exposes `/api/Auth/google-login`.  
* Uses library `Google.Apis.Auth` to validate and decode tokens.  
* Communication via HTTPS; tokens transmitted only once per session.  
* The backend does not yet store the user in the database.  

![Level 4 – Process View US 3.2.1](../images/placeholder.svg)

---

## 5. Implementation

### **Application Layer**
* `AuthService`  
  * Validates Google ID token using `GoogleJsonWebSignature`.  
  * Extracts identity data (`email`, `name`, `sub`).  

### **API Layer**
* `POST /api/Auth/google-login`  
  * Input: JSON containing Google `id_token`.  
  * Output: verified identity information or error message.  

### **DTOs**
* `AuthRequestDTO` (`idToken`)  
* `AuthResponseDTO` (`email`, `name`, `googleId`)  

### **Error Handling**
* `401 Unauthorized` – invalid or expired token.  
* `500 Internal Server Error` – unexpected validation failure.  

---

## 6. Integration / Demonstration

**Flow**

1. User logs in via Google.  
2. SPA receives `id_token` and sends it to backend.  
3. Backend validates token and returns verified user identity.  
4. UI confirms authenticated session start (pending role retrieval).  

**Example Request**

```json
{
  "idToken": "eyJhbGciOiJSUzI1NiIs..."
}
```

**Example Response**

```json
{
  "email": "user@gmail.com",
  "name": "João Silva",
  "googleId": "102938475610293847561"
}
```

**Expected Result** → The user’s identity is verified, enabling role loading (US 3.2.2).

---

## 7. Observations

* This US establishes the base authentication layer for all security-related features.  
* It removes the need for internal password storage and leverages secure OAuth2 flows.  
* Directly enables US 3.2.2 (role loading) and future access control logic.  
* Validation relies solely on Google’s signed ID token — no local credentials required.  
* System must ensure secure transmission (HTTPS) and reject invalid tokens.

---

### Admin API Key
The `LinkExternal` endpoint requires an `AdminApiKey` for authentication. This key must be configured in the server settings and is used to securely link external identities to existing users.

### External Identity Linking
External identities (`Provider`, `ProviderId`) are linked to users during authentication or via the admin API. The process ensures that each external identity is uniquely associated with a user.

### Database Transactions
Database transactions are used to ensure secure and consistent external identity linking. This prevents race conditions and ensures data integrity during the linking process.
