// Model definitions for Vessel Visit Execution (VVE)

/**
 * Operation stored in VVE
 */
export interface VveOperationDTO {
  imo?: string;
  operationType: string;
  dockId?: string;
  startISO?: string;
  endISO?: string;
  assignedResourceId?: string;
  assignedStaffId?: string;
  status?: string;
}

/**
 * Vessel Visit Execution DTO
 */
export interface VesselVisitExecutionDTO {
  vveId: string;
  vvnId: string;
  vesselIMO: string; // Vessel identifier (IMO) as per AC
  arrivalTime: string; // ISO date-time string
  userId: string;
  status: VveStatus;
  dockId?: string; // Currently assigned dock (optional)
  operations?: VveOperationDTO[]; // Operations executed for this VVE
}

/**
 * VVE Status enum
 */
export type VveStatus = 'InProgress' | 'Completed' | 'Cancelled';

/**
 * Allowed statuses for operations in VVE
 */
export enum OperationVVEStatus {
  Started = 'Started',
  Completed = 'Completed',
  Delayed = 'Delayed',
  Canceled = 'Canceled'
}

/**
 * DTO for creating a new VVE
 */
export interface CreateVveDTO {
  vvnId: string;
  arrivalTime: string; // ISO date-time string
  status?: VveStatus; // Optional, defaults to InProgress
  userId?: string; // Optional: name or id of the authenticated user creating the VVE
}

/**
 * Response when listing VVEs
 */
export interface VveListResponse {
  count: number;
  data: VesselVisitExecutionDTO[];
}

/**
 * Response when listing VVEs by VVN
 */
export interface VvesByVvnResponse {
  vvnId: string;
  count: number;
  data: VesselVisitExecutionDTO[];
}

/**
 * Response when creating or updating a VVE
 */
export interface VveResponse {
  message: string;
  data: VesselVisitExecutionDTO;
}

/**
 * UI Model for Update Berth Info form
 * Used in the update-berth component to hold form state
 */
export interface UpdateBerthInfoModel {
  dockId: string | null;
  actualArrive: string | null; // datetime-local format or ISO string
  notes: string | null;
}
