export interface IVveLogDTO {
  timestamp: Date;
  userId: string;
  notes: string;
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
  log?: IVveLogDTO;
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
}

