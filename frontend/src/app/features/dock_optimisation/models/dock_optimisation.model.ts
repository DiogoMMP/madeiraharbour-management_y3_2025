/**
 * Frontend models representing the schedule row / view model shape used in the UI.
 * These are lightweight and map to the DTOs via mappers.
 */
export interface ScheduleRowModel {
  vesselIMO: string;
  requestedArrivalHour?: number | null;
  latestDepartureHour?: number | null;
  actualArrivalHour?: number | null;
  estimatedDepartureHour?: number | null;
  unloadHours?: number | null;
  loadHours?: number | null;
  crane?: string | null; // resourceId
  dock?: string | null; // dockId
  staff?: string | null; // staff single id
  staffIds?: string[]; // optional multiple
}

