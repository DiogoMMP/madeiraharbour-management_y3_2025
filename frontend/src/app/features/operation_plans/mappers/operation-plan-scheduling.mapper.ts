import { ISchedulingRequestDTO, IMultiCraneSchedulingPayloadDTO, ICraneConfigDTO } from '../dto/operation-plan-scheduling.dto';

/**
 * Maps a schedule configuration object to a SchedulingRequestDTO for the C# API
 */
export function mapScheduleToSchedulingRequestDTO(
  schedule: {
    vesselIMO: string;
    requestedArrivalHour: number | null;
    latestDepartureHour: number | null;
    unloadHours: number | null;
    loadHours: number | null;
  },
  dockId: string | null,
  craneIds: string[],
  staffIds: string[],
  sequenceOrder: number
): ISchedulingRequestDTO {
  return {
    vesselImo: schedule.vesselIMO,
    unloadHours: schedule.unloadHours ?? null,
    loadHours: schedule.loadHours ?? null,
    assignedDockId: dockId ?? null,
    assignedStaffIds: staffIds,
    assignedCraneIds: craneIds,
    expectedArrivalHour: schedule.requestedArrivalHour ?? null,
    actualArrivalHour: schedule.requestedArrivalHour ?? null,
    expectedDepartureHour: schedule.latestDepartureHour ?? null,
    actualDepartureHour: schedule.latestDepartureHour ?? null,
    delayHours: 0,
    sequenceOrder
  };
}

/**
 * Maps an array of schedules to SchedulingRequestDTO[] for the C# API (single-crane)
 */
export function mapSchedulesToSchedulingRequestDTOs(
  schedules: { [imo: string]: any },
  vvnKeys: string[],
  dockId: string | null,
  craneId: string | null,
  staffIds: string[]
): ISchedulingRequestDTO[] {
  const craneIds = craneId ? [craneId] : [];

  return vvnKeys.map((key, idx) => {
    const s = schedules[key];
    return mapScheduleToSchedulingRequestDTO(
      {
        vesselIMO: s?.vesselIMO ?? key,
        requestedArrivalHour: s?.requestedArrivalHour ?? null,
        latestDepartureHour: s?.latestDepartureHour ?? null,
        unloadHours: s?.unloadHours ?? null,
        loadHours: s?.loadHours ?? null
      },
      dockId,
      craneIds,
      staffIds,
      idx
    );
  });
}

/**
 * Maps schedules and crane configuration to Multi-Crane Scheduling Payload DTO
 */
export function mapToMultiCraneSchedulingPayloadDTO(
  schedules: { [imo: string]: any },
  vvnKeys: string[],
  dockId: string | null,
  craneIds: string[],
  staffIds: string[]
): IMultiCraneSchedulingPayloadDTO {
  const vessels = vvnKeys.map((key, idx) => {
    const s = schedules[key];
    return mapScheduleToSchedulingRequestDTO(
      {
        vesselIMO: s?.vesselIMO ?? key,
        requestedArrivalHour: s?.requestedArrivalHour ?? null,
        latestDepartureHour: s?.latestDepartureHour ?? null,
        unloadHours: s?.unloadHours ?? null,
        loadHours: s?.loadHours ?? null
      },
      dockId,
      craneIds,
      staffIds,
      idx + 1
    );
  });

  const cranes: ICraneConfigDTO[] = craneIds.map(id => ({
    craneId: id,
    availableFromHour: 0,
    availableUntilHour: 23,
    maxConcurrentJobs: 1
  }));

  return {
    vessels,
    craneCount: craneIds.length,
    cranes,
    availableStaffCount: staffIds.length,
    maxHorizonHours: null
  };
}

