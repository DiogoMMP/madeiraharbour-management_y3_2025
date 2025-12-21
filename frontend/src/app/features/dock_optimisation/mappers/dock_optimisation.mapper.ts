import {
  IRebalanceRequestDTO,
  IRebalanceVesselDTO,
  IRebalanceDockDTO,
  IConfirmRebalanceRequestDTO,
  IReassignmentDTO
} from '../dto/dock_optimisation.dto';

/**
 * Maps schedule data to IRebalanceVesselDTO
 */
export function mapToRebalanceVesselDTO(
  vesselKey: string,
  schedule: any,
  index: number,
  initialDockId: string,
  staffIds: string[],
  craneIds: string[]
): IRebalanceVesselDTO {
  return {
    vesselImo: schedule?.vesselIMO ?? vesselKey,
    unloadHours: Number(schedule?.unloadHours ?? 0),
    loadHours: Number(schedule?.loadHours ?? 0),
    assignedDockId: initialDockId,
    assignedStaffIds: staffIds,
    assignedCraneIds: craneIds,
    expectedArrivalHour: Number(schedule?.requestedArrivalHour ?? 0),
    actualArrivalHour: Number(schedule?.requestedArrivalHour ?? 0),
    expectedDepartureHour: Number(schedule?.latestDepartureHour ?? 0),
    actualDepartureHour: Number(schedule?.latestDepartureHour ?? 0),
    delayHours: 0,
    sequenceOrder: index + 1
  };
}

/**
 * Maps dock data to IRebalanceDockDTO
 */
export function mapToRebalanceDockDTO(
  dockId: string,
  craneIds: string[],
  staffIds: string[]
): IRebalanceDockDTO {
  return {
    dockId,
    craneIds,
    staffIds
  };
}

/**
 * Maps complete rebalance request data to IRebalanceRequestDTO
 */
export function mapToRebalanceRequestDTO(
  vesselKeys: string[],
  schedules: { [key: string]: any },
  dockIds: string[],
  craneIds: string[],
  staffIds: string[],
  popSize?: number | null,
  maxGen?: number | null,
  timeLimit?: number | null
): IRebalanceRequestDTO {
  // Map vessels
  const vessels = vesselKeys.map((key, idx) =>
    mapToRebalanceVesselDTO(
      key,
      schedules[key],
      idx,
      dockIds[0] || '', // Initial dock assignment
      staffIds,
      craneIds
    )
  );

  // Map docks
  const docks = dockIds.map(dockId =>
    mapToRebalanceDockDTO(dockId, craneIds, staffIds)
  );

  return {
    vessels,
    docks,
    popSize: popSize || 50,
    maxGen: maxGen || 100,
    timeLimit: timeLimit || 30
  };
}

/**
 * Maps table row to IReassignmentDTO
 */
export function mapToReassignmentDTO(row: any): IReassignmentDTO {
  const vvnId = row.vvnId || '';
  const dockId = row.dock || '';

  if (!vvnId) {
    console.error('Missing vvnId for row:', row);
  }

  if (!dockId) {
    console.error('Missing dock for row:', row);
  }

  return {
    vesselVisitNotificationId: vvnId,
    newDockId: dockId
  };
}

/**
 * Maps complete confirm request data to IConfirmRebalanceRequestDTO
 */
export function mapToConfirmRebalanceRequestDTO(
  officerId: string,
  tableRows: any[]
): IConfirmRebalanceRequestDTO {
  console.log('Creating confirm rebalance payload from table rows:', tableRows);

  const reassignments = tableRows
    .map(mapToReassignmentDTO)
    .filter(r => r.vesselVisitNotificationId && r.newDockId); // Only include valid reassignments

  console.log('Generated reassignments:', reassignments);

  return {
    officerId,
    reassignments
  };
}

