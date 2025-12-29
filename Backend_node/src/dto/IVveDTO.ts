export interface IVveLogDTO {
  timestamp: Date;
  userId: string;
  notes: string;
  dockId?: string;
  operations?: IOperationVveDTO[];
}

interface IOperationVveDTO {
  imo: string;
  operationType: string;
  dockId: string;
  startISO: Date;
  endISO: Date;
  assignedResourceId?: string;
  assignedStaffId?: string;
  status: string;
}

/**
 * Data Transfer Object for Vessel Visit Execution
 */
export interface IVveDTO {
  vveId: string;
  vvnId: string;
  vesselIMO: string; // Vessel identifier as per AC
  arrivalTime: Date;
  userId: string;
  status: string;
  dockId?: string;
  log?: IVveLogDTO[];
  operations?: IOperationVveDTO[];
}

/**
 * Input DTO for creating a Vessel Visit Execution
 */
export interface IVveInputDTO {
  vvnId: string;
  vesselIMO: string; // Vessel identifier as per AC
  arrivalTime: Date;
  userId: string;
  status?: string; // Optional, defaults to 'InProgress'
  // Note: operations should not be provided at creation; updates go through updateOperations endpoint
}
