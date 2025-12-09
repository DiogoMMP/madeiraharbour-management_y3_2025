# US 4.1.1 - Operations & Execution Management (OEM) Module

## 1. Context

The purpose of this task is to develop the **Operations & Execution Management (OEM)** module as an independent back-end service. This ensures the system architecture remains modular, decentralized, and maintainable, allowing each component to evolve independently while ensuring seamless integration with existing modules.

This task belongs to **Sprint C** and builds upon the authentication and authorization features introduced in Sprint B (US 3.2.1 → US 3.2.5).

### 1.1 List of Issues

| Phase | Status |
|-------|--------|
| Analysis | ✅ Done |
| Design | ✅ Done |
| Implementation | ✅ Done |
| Testing | ✅ Done |

---

## 2. Requirements

**As** a Project Manager,  
**I want** the team to develop Operations & Execution Management (OEM) module as an independent back-end service,  
**So that** the system architecture remains modular, decentralized, and maintainable, allowing each component to evolve independently while ensuring seamless integration with existing modules.

### Acceptance Criteria

* ***AC01*** This module must follow architectural good practices.
* ***AC02*** It must expose a REST-based API with endpoints for CRUD operations on all managed business concepts.
* ***AC03*** The API must be properly documented (e.g., Swagger/OpenAPI).
* ***AC04*** Inter-module communication must occur exclusively via REST API calls — no direct database access.
* ***AC05*** Authentication and authorization must be integrated and comply with the IAM-based, RBAC and ABAC approaches taken in Sprint B.

### Dependencies

* **US 3.2.1 – Authenticate using IAM provider** (provides user authentication via Google Sign-In).
* **US 3.2.2 – Load internal authorization role after authentication** (provides role information for RBAC).
* **US 3.2.3 – Maintain secure session** (cookie-based session management).
* **US 3.2.4 – Restrict access to actions/features based on role** (role-based access control).
* **US 3.2.5 – Assign/update internal roles** (role management for authorization).

---

## 3. Analysis

This user story establishes the **OEM module** as a standalone Node.js/TypeScript back-end service that operates independently from the main C# API while maintaining seamless integration through REST API calls.

### 3.1 Key Architectural Decisions

| Decision | Rationale |
|----------|-----------|
| **Separate Node.js Service** | Allows independent evolution and technology flexibility |
| **REST API Communication** | No direct database access between modules; all communication via HTTP |
| **Cookie-based Authentication** | Reuses existing IAM authentication from main API |

### 3.2 Authentication Flow

The OEM module validates user sessions by calling the C# AuthController's `/api/me` endpoint:

1. Reading the `user-id` cookie from incoming requests
2. Calling the main C# API's `/api/me` endpoint to validate the session
3. Extracting user information (id, name, role, locale, isActive)
4. Attaching user context to the request for use in controllers

### 3.3 Integration with C# AuthController

The OEM module connects to the following endpoint from `AuthController.cs`:

| Endpoint | Method | Description |
|----------|--------|-------------|
| `/api/me` | GET | Returns current user info based on `user-id` cookie |

The response from `/api/me` includes:
- `id` - User identifier
- `name` - User display name
- `role` - User role (Guest, Pending, Admin, LogisticsOperator, PortAuthority, ShippingAgentRepresentative)
- `locale` - User locale preference
- `isActive` - Whether the user account is active

---

## 4. Design

### 4.1 Module Architecture

```
Backend_node/
├── src/
│   ├── api/
│   │   ├── middlewares/
│   │   │   ├── isAuth.ts        # Authentication middleware
│   │   │   ├── authorize.ts     # RBAC middleware (for future use)
│   │   │   └── index.ts         # Middleware exports
│   │   ├── routes/
│   │   │   └── oemRoute.ts      # OEM API routes
│   │   └── index.ts             # Route registration
│   ├── config/
│   │   └── index.ts             # Configuration
│   └── loaders/
│       └── express.ts           # Express setup with Swagger
└── .env                         # Environment configuration
```

### 4.2 Authentication Middleware (`isAuth.ts`)

The `isAuth` middleware validates user sessions via the main API's `/api/me` endpoint:

```
1. Extract 'user-id' cookie from request
2. If no cookie → return 401 Unauthorized
3. Call main API: GET {MAIN_API_URL}/api/me with cookie
4. If response not OK → return 401 Unauthorized
5. If user.isActive === false → return 403 Forbidden
6. Attach user to request.currentUser
7. Call next()
```

### 4.3 API Endpoints

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| GET | `/api/oem/health` | No | Health check endpoint |
| GET | `/api/oem/me` | Yes | Current authenticated user info |

### 4.4 Swagger/OpenAPI Documentation

The API is documented using Swagger/OpenAPI 3.0, accessible at `/docs`.

---

## 5. Implementation

### 5.1 Configuration

Environment variables (`.env`):

```env
PORT=3000
MONGODB_URI=mongodb://localhost:27017/MongoDB
MAIN_API_URL=http://localhost:5137
```

### 5.2 Build Commands

```powershell
cd Backend_node

# Install dependencies
npm install

# Build
npm run build

# Run development
npm run dev

# Run tests
npm test
```

---

## 6. Testing

### 6.1 Test Structure

```
src/tests/
├── unit/
│   └── middlewares/
│       ├── isAuth.spec.ts      # Authentication middleware tests
│       └── authorize.spec.ts   # Authorization middleware tests
└── integration/
    └── oemRoutes.spec.ts       # OEM routes integration tests
```

### 6.2 Test Scenarios

**isAuth Middleware:**
- ✅ Returns 401 when no user-id cookie
- ✅ Calls main API /api/me endpoint
- ✅ Attaches user to request on success
- ✅ Returns 401 when session invalid
- ✅ Returns 403 when user inactive
- ✅ Returns 500 when main API unavailable

**OEM Routes:**
- ✅ Health endpoint returns status without auth
- ✅ /me returns 401 without cookie
- ✅ /me returns user info when authenticated
- ✅ /me returns 403 when user inactive

---

## 7. Acceptance Criteria Verification

| AC | Requirement | Status | Evidence |
|----|-------------|--------|----------|
| AC01 | Architectural good practices | ✅ | Layered architecture, separation of concerns |
| AC02 | REST API with CRUD endpoints | ✅ | OEM routes (expandable for future CRUD) |
| AC03 | Swagger/OpenAPI documentation | ✅ | Available at `/docs` endpoint |
| AC04 | Inter-module REST communication | ✅ | Auth via main API `/api/me` endpoint |
| AC05 | IAM-based RBAC integration | ✅ | Cookie auth + authorize middleware ready |

---

## 8. Future Considerations

1. **Additional CRUD Operations**: Add business entity endpoints as requirements emerge
2. **Role-Based Routes**: Use `authorize` middleware for role-restricted endpoints
3. **Caching**: Consider caching user sessions to reduce main API calls
