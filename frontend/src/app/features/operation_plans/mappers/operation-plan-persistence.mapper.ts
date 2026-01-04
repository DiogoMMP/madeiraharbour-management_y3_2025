import {
  IOperationPlanDTO,
  IDateDTO,
  IDockDTO,
  IResourceDTO,
  IStaffDTO,
  IOperationDTO
} from '../dto/operation-plan.dto';

/**
 * Maps multiple schedule rows (vessels) into a single aggregated OperationPlanDTO.
 * This DTO is sent to POST /api/operationplans to persist the plan.
 *
 * @param rows - Array of schedule rows (each representing a vessel with assigned dock/crane/staff)
 * @param author - User creating the plan
 * @param algorithm - Algorithm used (e.g., 'greedy', 'bruteforce', 'genetic')
 * @param planDate - ISO date string for the operation plan day (YYYY-MM-DD)
 * @returns Complete OperationPlanDTO ready to be persisted
 */
export function mapScheduleTableToOperationPlanDTO(
  rows: any[],
  author: string,
  algorithm: string,
  planDate: string
): IOperationPlanDTO {
  if (!rows || rows.length === 0) {
    throw new Error('Cannot create OperationPlan from empty schedule table');
  }

  // Parse dates
  const dayObj = parseDateString(planDate);
  const createdAtObj = parseDateString(new Date().toISOString().split('T')[0]);

  // Collect unique docks, resources, staff
  const docksMap = new Map<string, IDockDTO>();
  const resourcesMap = new Map<string, IResourceDTO>();
  const staffMap = new Map<string, IStaffDTO>();
  const operations: IOperationDTO[] = [];

  rows.forEach((row) => {
    const imo = row.vesselIMO || row.imo;
    if (!imo) return; // Skip rows without IMO

    const dockId = row.dock || row.dockId;
    const resourceId = row.crane || row.resourceId;
    const staffId = (row.staffIds && row.staffIds.length > 0) ? row.staffIds[0] : (row.staff || row.staffId);

    if (!dockId || !resourceId || !staffId) {
      console.warn(`Row for IMO ${imo} missing dock/resource/staff; skipping.`);
      return;
    }

    // Add dock (unique)
    if (!docksMap.has(dockId)) {
      docksMap.set(dockId, { dockId });
    }

    // Add resource (unique by resourceId)
    if (!resourcesMap.has(resourceId)) {
      resourcesMap.set(resourceId, {
        resourceId,
        dockId,
        assignedStaffId: staffId
      });
    }

    // Add staff (unique by staffId)
    if (!staffMap.has(staffId)) {
      staffMap.set(staffId, {
        staffId,
        dockId,
        assignedResourceId: resourceId
      });
    }

    // Build operations for this vessel (Preparing -> Unloading -> Loading)
    const startHour = row.actualArrivalHour ?? row.requestedArrivalHour ?? 0;
    const preparingHours = 1; // Default preparing time
    const unloadHours = row.unloadHours ?? 0;
    const loadHours = row.loadHours ?? 0;

    let currentHour = startHour;

    // Preparing operation
    if (preparingHours > 0) {
      operations.push({
        imo,
        operationType: 'Preparing',
        dockId,
        timeWindow: {
          startHour: currentHour,
          endHour: currentHour + preparingHours
        },
        assignedResourceId: resourceId,
        assignedStaffId: staffId
      });
      currentHour += preparingHours;
    }

    // Unloading operation
    if (unloadHours > 0) {
      operations.push({
        imo,
        operationType: 'Unloading',
        dockId,
        timeWindow: {
          startHour: currentHour,
          endHour: currentHour + unloadHours
        },
        assignedResourceId: resourceId,
        assignedStaffId: staffId
      });
      currentHour += unloadHours;
    }

    // Loading operation
    if (loadHours > 0) {
      operations.push({
        imo,
        operationType: 'Loading',
        dockId,
        timeWindow: {
          startHour: currentHour,
          endHour: currentHour + loadHours
        },
        assignedResourceId: resourceId,
        assignedStaffId: staffId
      });
      // currentHour += loadHours; // Not needed for last operation
    }
  });

  // Assemble final DTO
  return {
    imo: rows[0].vesselIMO || rows[0].imo, // Primary vessel IMO (or use first one)
    day: dayObj,
    author,
    algorithm,
    docks: Array.from(docksMap.values()),
    resources: Array.from(resourcesMap.values()),
    staff: Array.from(staffMap.values()),
    operations,
    createdAt: createdAtObj
  };
}

/**
 * Helper: Parse ISO date string (YYYY-MM-DD) to IDateDTO
 */
function parseDateString(dateStr: string): IDateDTO {
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) {
    const now = new Date();
    return { day: now.getDate(), month: now.getMonth() + 1, year: now.getFullYear() };
  }
  return {
    day: d.getDate(),
    month: d.getMonth() + 1,
    year: d.getFullYear()
  };
}

/**
 * Maps schedule table rows to an array of OperationPlanDTOs (one per vessel/IMO).
 * This is used when the backend expects an array of operation plans.
 *
 * @param rows - Array of schedule rows
 * @param author - User creating the plans
 * @param algorithm - Algorithm used
 * @param planDate - ISO date string for the operation plan day (YYYY-MM-DD)
 * @returns Array of IOperationPlanDTO
 */
export function mapScheduleTableToOperationPlanDTOs(
  rows: any[],
  author: string,
  algorithm: string,
  planDate: string
): IOperationPlanDTO[] {
  if (!rows || rows.length === 0) {
    return [];
  }

  const dayObj = parseDateString(planDate);
  const createdAtObj = parseDateString(new Date().toISOString().split('T')[0]);

  // Group rows by IMO
  const rowsByIMO = new Map<string, any[]>();
  rows.forEach(row => {
    const imo = row.vesselIMO || row.imo;
    if (!imo) return;
    if (!rowsByIMO.has(imo)) {
      rowsByIMO.set(imo, []);
    }
    rowsByIMO.get(imo)!.push(row);
  });

  // Create one OperationPlanDTO per IMO
  const plans: IOperationPlanDTO[] = [];

  rowsByIMO.forEach((vesselRows, imo) => {
    const docksMap = new Map<string, IDockDTO>();
    const resourcesMap = new Map<string, IResourceDTO>();
    const staffMap = new Map<string, IStaffDTO>();
    const operations: IOperationDTO[] = [];

    vesselRows.forEach((row) => {
      const dockId = row.dock || row.dockId;
      const resourceId = row.crane || row.resourceId;
      const staffId = (row.staffIds && row.staffIds.length > 0) ? row.staffIds[0] : (row.staff || row.staffId);

      if (!dockId || !resourceId || !staffId) {
        console.warn(`Row for IMO ${imo} missing dock/resource/staff; skipping.`);
        return;
      }

      // Add unique dock, resource, staff
      if (!docksMap.has(dockId)) {
        docksMap.set(dockId, { dockId });
      }
      if (!resourcesMap.has(resourceId)) {
        resourcesMap.set(resourceId, {
          resourceId,
          dockId,
          assignedStaffId: staffId
        });
      }
      if (!staffMap.has(staffId)) {
        staffMap.set(staffId, {
          staffId,
          dockId,
          assignedResourceId: resourceId
        });
      }

      // Build operations for this vessel
      const startHour = row.actualArrivalHour ?? row.requestedArrivalHour ?? 0;
      const preparingHours = 1;
      const unloadHours = row.unloadHours ?? 0;
      const loadHours = row.loadHours ?? 0;

      let currentHour = startHour;

      // Preparing operation
      if (preparingHours > 0) {
        operations.push({
          imo,
          operationType: 'Preparing',
          dockId,
          timeWindow: { startHour: currentHour, endHour: currentHour + preparingHours },
          assignedResourceId: resourceId,
          assignedStaffId: staffId
        });
        currentHour += preparingHours;
      }

      // Unloading operation
      if (unloadHours > 0) {
        operations.push({
          imo,
          operationType: 'Unloading',
          dockId,
          timeWindow: { startHour: currentHour, endHour: currentHour + unloadHours },
          assignedResourceId: resourceId,
          assignedStaffId: staffId
        });
        currentHour += unloadHours;
      }

      // Loading operation
      if (loadHours > 0) {
        operations.push({
          imo,
          operationType: 'Loading',
          dockId,
          timeWindow: { startHour: currentHour, endHour: currentHour + loadHours },
          assignedResourceId: resourceId,
          assignedStaffId: staffId
        });
      }
    });

    // Create one OperationPlanDTO for this IMO
    plans.push({
      imo,
      day: dayObj,
      author,
      algorithm,
      docks: Array.from(docksMap.values()),
      resources: Array.from(resourcesMap.values()),
      staff: Array.from(staffMap.values()),
      operations,
      createdAt: createdAtObj
    });
  });

  return plans;
}
