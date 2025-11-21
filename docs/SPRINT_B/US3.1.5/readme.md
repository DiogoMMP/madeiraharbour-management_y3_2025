# **US 3.1.5 — Provide Suitable SPA Pages/Forms for Authorized Actions**

## **1. Context**

The purpose of this user story is to ensure that the SPA (front-end application) offers all system users a complete and intuitive graphical interface to perform the actions they are authorized to execute. This includes creating, updating, listing, filtering, and interacting with entities previously implemented in Sprint A (e.g., Vessel Visit Notifications, Storage Areas, Physical Resources, etc.).

This functionality belongs to **Sprint B**, extending the usability of the system by making the previously developed backend APIs accessible through user-friendly and role-protected pages.

This user story introduces **client-side form validation**, **UI navigation flows**, and **synchronization with REST APIs**, ensuring users can efficiently perform operations aligned with their assigned roles.

---

## **1.1 List of Issues**

* Analysis: ✅ Done
* Design:  ✅ Done
* Implement:  ✅ Done
* Test: ✅ Done

---

## **2. Requirements**

**As** a System User,

**I want** the SPA to provide suitable pages/forms to perform the actions I am authorized to
**So that** I can interact with the system through a graphical interface.

### **Acceptance Criteria**

* **AC01:** Forms must validate required fields before submission.
* **AC02:** Navigation to pages must respect role-based menu rules (from US 3.1.3).
* **AC03:** The SPA must fetch and persist data via the corresponding REST APIs.
* **AC04:** List views must support search and filtering as defined in Sprint A.
* **AC05:** SPA development priority must follow this order:

    1. US 2.2.7/8/9/10 – Vessel Visit Notifications
    2. US 2.2.4 – Storage Areas
    3. US 2.2.12 – Physical Resources
    4. US 2.2.3 – Docks
    5. US 2.2.2 – Vessels
    6. US 2.2.5 – Shipping Agent Organizations & Representatives

### **Dependencies**

* All backend functionality from Sprint A must be implemented and accessible through REST endpoints.
* Role-based access control (US 3.1.3) must be active.
* Authentication and authorization from US 3.2.x must be functional.

---

## **3. Analysis**

US 3.1.5 defines the **core functional interface** through which end users interact with the system.
Unlike User Stories in Sprint A (which focused on backend logic), this story focuses on **SPA pages, forms, lists, validation, and API connectivity**.

Each functional area from Sprint A (e.g., Docks, Storage Areas, Vessels) must expose:

* **Create Form**
* **Update Form**
* **Details View (optional)**
* **List View with filtering/search**
* **API service integrations**
* **Role-based visibility**
* **Client-side validation and UI feedback**

This aligns the SPA with:

* The backend’s domain rules and constraints
* The authorization model
* The UX flow defined by the project
* The extensibility expected for Sprint C

The SPA must treat each Sprint A aggregate similarly, respecting how their backend APIs were structured (DTOs, validation behavior, error responses).

Because several functionalities are mission-critical (e.g., Vessel Visit Notifications), their pages must be implemented first.

---

## **4. Design**

### **Process View Diagrams**

#### **Level 3 - Component Diagram**

![Level 3](../../SPRINT_B/US3.1.5/images/level3_process_view_us2.2.1.svg "Level 3 - Component Diagram")

#### **Level 4 - Get Request diagram**

![Level 4 Get Request](../../SPRINT_B/US3.1.5/images/level4_process_view_get.svg "Level 4 - Get Request")

#### **Level 4 - Post/Put Request diagrams**

![Level 4 Post Request](../../SPRINT_B/US3.1.5/images/level4_process_view_post.svg "Level 4 - Post Request")

![Level 4 Put Request](../../SPRINT_B/US3.1.5/images/level4_process_view_put.svg "Level 4 - Put Request")

---

## **5. Implementation**

Implementation adheres to the SPA framework selected (React/Angular/Vue).

### **Component Structure Example (React)**

```
src/
 ├─ components/
 │   ├─ forms/
 │   ├─ tables/
 │   └─ common/
 ├─ pages/
 │   ├─ vessel-visit-notifications/
 │   ├─ storage-areas/
 │   ├─ resources/
 │   ├─ docks/
 │   ├─ vessels/
 │   └─ organizations/
 ├─ services/
 │   ├─ api/
 │   ├─ auth/
 │   └─ feature-specific services
 ├─ routing/
 └─ store/ (optional)
```

### **Key Implementation Requirements**

* **Form Validation:**

    * Required fields
    * Patterns (e.g., numeric fields, identifiers)
    * Visual feedback near fields

* **Role-Based Navigation:**

    * Ensure routes are protected via guards
    * Disable menu items for unauthorized users

* **API Integration:**

    * Axios/Fetch with token injection
    * Unified error handling layer
    * DTO alignment with backend

* **List Views:**

    * Table component with search bar
    * Filter controls
    * Pagination (if needed)

### **Implementation Priorities**

1. Vessel Visit Notifications (4 user stories)
2. Storage Areas
3. Physical Resources
4. Docks
5. Vessels
6. Shipping Agent Organizations & Representatives

---

## **6. Integration / Demonstration**

To validate US 3.1.5 implementation:

### **End-to-End Workflow**

1. Start backend services (Sprint A modules).
2. Start SPA in development mode.
3. Authenticate via IAM.
4. Observe role-based menus appear.
5. Open “Storage Areas”.

    * List loads via REST API
    * Filtering works
6. Create new Storage Area.

    * Form loads
    * Required fields validated
    * POST request succeeds
7. Update existing Storage Area.
8. Perform equivalent tests for:

    * Docks
    * Vessels
    * Organizations
    * Physical Resources
    * Vessel Visit Notifications

### **Verification Checklist**

* All pages load according to user role.
* All forms validate before submission.
* All data operations use backend REST APIs.
* Errors are displayed clearly.
* List pages support search and filtering.

---

## **7. Observations**

* **Consistency with backend domain constraints** is critical (e.g., IMO number validation must match).
* **Error messages from backend must be mapped into UI-friendly messages**, preserving detail without exposing internal structures.
* The SPA must be designed to scale with Sprint C, especially regarding scheduling and 3D visualization.
* Forms should use reusable components (inputs, selectors, error labels) to reduce duplication.
* List/table components should be generalized to ensure consistency across all entity screens.

---

If you want, I can also generate:

✅ The full UI wireframes for US 3.1.5
✅ The folder structure for React/Angular/Vue
✅ Example API service classes
✅ Example pages (Create/Update/List) in your chosen framework
Just tell me what you need!
