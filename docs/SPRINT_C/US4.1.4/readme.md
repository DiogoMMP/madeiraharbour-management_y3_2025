# US 4.1.4 – Update Operation Plans

## 1. Context

The Logistics Operator needs the ability to manually update the Operation Plan of a given Vessel Visit Notification (VVN) to accommodate last-minute adjustments, such as changes in resource allocation or timing. This user story focuses on providing the necessary functionality in both the REST API and the Single Page Application (SPA) to facilitate these updates while ensuring data integrity and consistency.

### 1.1 List of issues

Analysis: ✅ Done  
Design: ✅ Done  
Implement: In Progress  
Test: In progress

---

## 2. Requirements

**As** a Logistics Operator,,  
**I want** to manually update the Operation Plan of a given VVN,  
**So that** last-minute adjustments (e.g., resource or timing changes) can be made when needed.  

### Acceptance Criteria

* ***AC01***  The REST API must provide update endpoints.  
* ***AC02***  The SPA must allow editing key plan fields (e.g., crane assignment, start/end time, staff).  
* ***AC03***  Changes must be validated and logged (date, author, reason for change).
* ***AC04***  The system must alert the user if the updated plans introduce possible inconsistencies with related VVNs and resource availability (e.g., cranes or staff).  

### Dependencies

* US 4.1.2 — Generate Operation Plans for Vessel Visit Notifications (VVNs)

---

## 3. Analysis

**Same as US4.1.2**

## 4. Design

![Level 3 Backend](../../SPRINT_C/US4.1.4/images/level3_process_view_Backend.svg)

![Level 3 Frontend](../../SPRINT_C/US4.1.4/images/level3_process_view_frontend.svg)

![Level 4 Frontend](../../SPRINT_C/US4.1.4/images/level4_process_view_frontend.svg)

![Level 4 Backend](../../SPRINT_C/US4.1.4/images/level4_process_view_Backend.svg)

## 5. Implementation



## 6. Integration / Demonstration



## 7. Observations

