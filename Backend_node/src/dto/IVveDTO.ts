/**
 * Data Transfer Object for Vessel Visit Execution
 */
export interface IVveDTO {
  vveId: string;
  vvnId: string;
  arrivalTime: Date;
  userId: string;
  status: string;
}

/**
 * Input DTO for creating a Vessel Visit Execution
 */
export interface IVveInputDTO {
  vvnId: string;
  arrivalTime: Date;
  userId: string;
  status?: string; // Optional, defaults to 'InProgress'
}

