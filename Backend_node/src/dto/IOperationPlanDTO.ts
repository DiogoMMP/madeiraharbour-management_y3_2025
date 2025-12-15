/**
 * DTO for assigned resource within an operation.
 */
export interface IAssignedResourceDTO {
  resourceId: string;
  type: string;
  quantity: number;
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
  timeWindow: ITimeWindowDTO;
  assignedResource: IAssignedResourceDTO;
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
  operations: IOperationDTO[];
  createdAt: IDateDTO;
}

