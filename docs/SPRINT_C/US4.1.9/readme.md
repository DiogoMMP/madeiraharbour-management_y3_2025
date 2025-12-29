# US 4.1.9 – Update VVE Record

## 1. Context

This user story is part of Sprint C, focused on developing the Vessel Voyage Execution (VVE) module within the Terminal Operating System (TOS). The VVE module is essential for tracking and managing the execution of vessel operations in real-time, ensuring that logistics operators can efficiently monitor and update the status of various operations associated with vessel arrivals.

### 1.1 List of issues

Analysis: ✅ Done  
Design: ✅ Done  
Implement: ✅ Done  
Test: ✅ Done

---

## 2. Requirements

**As** a Logistics Operator,  
**I want** to update an in progress VVE with executed operations,  
**So that** the system reflects real execution progress and performance.

### Acceptance Criteria

* ***AC01***  Executed operations (mainly) derive from planned operations, which may be used to easy recording execution of operations.

* ***AC02*** The SPA must allow the operator to confirm or modify start/end times and resource usage.

* ***AC03*** The corresponding planned operations must be marked as “started,” “completed,” or “delayed.”

* ***AC04*** Execution updates must be stored with timestamps and operator ID.

* ***AC05*** Completion status must synchronize with the corresponding Operation Plan for comparison.

### Client Clarifications

[Ligação dos conceitos VVE e Operation Plan](https://moodle.isep.ipp.pt/mod/forum/discuss.php?d=2216)

> Relationship between VVE and VVN: A VVE (Vessel Voyage Execution) is always relative to a VVN. Therefore, the Operation Plan associated with a VVE is the one established for that respective VVN.

> Planned vs. Executed: The data regarding the actual execution of operations (VVE) is distinct from the planned data (Operation Plan). The system must handle discrepancies between the two.

> Example: A container unloading operation may be scheduled (Planned) to begin at 1:52 PM, but in practice (Execution), it only begins at 2:01 PM, resulting in a recorded delay.
 

[US 4.1.9](https://moodle.isep.ipp.pt/mod/forum/discuss.php?d=2414)

> Sincronização Planeamento vs. Execução: A "sincronização" refere-se à necessidade do sistema ligar a informação das operações planeadas (do Plano de Operações da VVN) com as operações efetivamente executadas (na VVE). É necessário criar um registo de execução com os tempos reais (início/fim) para contrastar com os planeados.

> Dinâmica dos Estados: O estado das operações deve ser atualizado dinamicamente. Por exemplo, se uma operação anterior demora mais que o previsto, as operações subsequentes devem refletir um estado de atraso (ex: "Por Iniciar - Atrasada") mesmo que ainda não tenham sido iniciadas manualmente. 

> Objetivo da Comparação: A ligação entre dados planeados e reais serve para análise de negócio. Permite calcular desvios, como verificar que uma operação começou 1 minuto antes do previsto, mas a sua duração excedeu o planeado em 2 minutos.

### Dependencies

* * **US 4.1.7** – Create VVE Record

---

## 3. Analysis

Same as US 4.1.7

---

## 4. Design

### Level 1 – Process View

![Level 1 - Process View](images/level1_process_view_us4.1.9.svg)

### Level 2 – Process View

![Level 2 - Process View](images/level2_process_view_us4.1.9.svg)

### Level 3 – Process View Frontend

![Level 3 Frontend](images/level3_process_view_us4.1.9_frontend.svg)

### Level 3 – Process View Backend

![Level 3 Backend](images/level3_process_view_us4.1.9_backend.svg)

### Level 4 – Process View Frontend

![Level 4 Frontend](images/level4_process_view_us4.1.9_frontend.svg)

### Level 4 – Process View Backend

![Level 4 Backend](images/level4_process_view_us4.1.9_backend.svg)

---


### 5. Implementation

Same as US 4.1.7

## 6. Observations

Same as US 4.1.7