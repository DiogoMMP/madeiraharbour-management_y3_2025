/**
 * DTOs for Operation Plan Scheduling (C# API)
 * These DTOs represent the structure expected by the scheduling algorithms
 */

/**
 * Single vessel schedule DTO for scheduling algorithms
 */
export interface ISchedulingRequestDTO {
  vesselImo: string;
  unloadHours: number | null;
  loadHours: number | null;
  assignedDockId: string | null;
  assignedStaffIds: string[];
  assignedCraneIds: string[];
  expectedArrivalHour: number | null;
  actualArrivalHour: number | null;
  expectedDepartureHour: number | null;
  actualDepartureHour: number | null;
  delayHours: number;
  sequenceOrder: number;
}

/**
 * Crane configuration DTO for multi-crane algorithms
 */
export interface ICraneConfigDTO {
  craneId: string;
  availableFromHour: number;
  availableUntilHour: number;
  maxConcurrentJobs: number;
}

/**
 * Multi-crane scheduling payload DTO
 */
export interface IMultiCraneSchedulingPayloadDTO {
  vessels: ISchedulingRequestDTO[];
  craneCount: number;
  cranes: ICraneConfigDTO[];
  availableStaffCount: number;
  maxHorizonHours: number | null;
}

