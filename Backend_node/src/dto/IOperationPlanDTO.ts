/**
 * DTO for a dock within an operation plan.
 */
export interface IDockDTO {
  dockId: string;
}

/**
 * DTO for a physical resource within an operation plan.
 */
export interface IResourceDTO {
  resourceId: string;
  dockId: string;
  assignedStaffId: string | null;
}

/**
 * DTO for a staff member within an operation plan.
 */
export interface IStaffDTO {
  staffId: string;
  dockId: string;
  assignedResourceId: string | null;
}

/**
 * DTO for time window within an operation.
 * Hours in range 1-24.
 */
export interface ITimeWindowDTO {
  startHour: number;
  endHour: number;
}

/**
 * DTO for a single operation within an operation plan.
 * Operations are ordered: Preparing -> Unloading -> Loading
 */
export interface IOperationDTO {
  imo: string;
  operationType: string; // 'Preparing' | 'Unloading' | 'Loading'
  dockId: string;
  timeWindow: ITimeWindowDTO;
  assignedResourceId: string;
  assignedStaffId: string;
}

/**
 * DTO for date value object.
 */
export interface IDateDTO {
  day: number;
  month: number;
  year: number;
}

/**
 * DTO for OperationPlan aggregate.
 */
export default interface IOperationPlanDTO {
  id?: string; // Optional - auto-generated on creation
  imo: string; // Vessel IMO number (7 digits)
  day: IDateDTO;
  author: string;
  algorithm: string;
  docks: IDockDTO[];
  resources: IResourceDTO[];
  staff: IStaffDTO[];
  operations: IOperationDTO[];
  createdAt: IDateDTO;
  changeLogs?: IChangeLogDTO[]; // Audit trail for manual updates
  groupId?: string; // Optional group id assigned when plans are created in batch (e.g., GP-1)
}

/**
 * DTO for change log entries within an operation plan.
 */
export interface IChangeLogDTO {
  date: IDateDTO;
  author: string;
  reason: string;
}

/**
 * DTO for generating an Operation Plan from cargo manifest data.
 * Receives all operation data together and generates the proper OperationPlanDTO
 * with operations in order: Preparing -> Unloading -> Loading
 */
export interface ICargoManifestDTO {
  /** Vessel IMO number (7 digits) */
  imo: string;
  /** Day for the operation plan */
  day: IDateDTO;
  /** Author (user who created the plan) */
  author: string;
  /** Algorithm to use for scheduling */
  algorithm: string;
  /** Dock ID where operations will take place */
  dockId: string;
  /** Resource ID (crane, etc.) to assign */
  resourceId: string;
  /** Staff ID to assign */
  staffId: string;
  /** Total time for VVN at port in hours */
  totalTimeHours: number;
  /** Time for preparing operations in hours (optional, defaults to 0) */
  preparingTimeHours?: number;
  /** Time for unloading operations in hours */
  unloadingTimeHours: number;
  /** Time for loading operations in hours */
  loadingTimeHours: number;
  /** Start hour for operations (1-24) */
  startHour: number;
}
