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
 */
export interface ITimeWindowDTO {
  startHour: number;
  endHour: number;
}

/**
 * DTO for a single operation within an operation plan.
 */
export interface IOperationDTO {
  imo: string;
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
  day: IDateDTO;
  author: string;
  algorithm: string;
  docks: IDockDTO[];
  resources: IResourceDTO[];
  staff: IStaffDTO[];
  operations: IOperationDTO[];
  createdAt: IDateDTO;
}
