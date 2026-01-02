/**
 * DTO for ComplementaryTaskRecord
 */
export interface IComplementaryTaskRecordDTO {
  taskRecordId: string;
  taskCategoryId: string;
  vveId: string;
  createdBy: string;
  assignedStaff: string[];
  startTime: string; // ISO string (required)
  endTime: string;   // ISO string (required)
  status: string;    // TaskStatusEnum value
  executionMode: string; // TaskExecutionModeEnum value
  notes?: string;
  durationMinutes?: number | null;
  blocksCargoOperations: boolean;
  createdAt: string; // ISO string
  updatedAt: string; // ISO string
}

/**
 * Input DTO for creating a ComplementaryTaskRecord
 */
export interface ICreateComplementaryTaskRecordDTO {
  taskCategoryId: string;
  vveId: string;
  createdBy: string;
  assignedStaff: string[];
  startTime: string; // ISO string (required)
  endTime: string;   // ISO string (required)
  executionMode: 'Parallel' | 'Blocking';
  notes?: string;
}

/**
 * Input DTO for updating a ComplementaryTaskRecord
 */
export interface IUpdateComplementaryTaskRecordDTO {
  assignedStaff?: string[];
  startTime?: string;  // ISO string (optional for updates)
  endTime?: string;    // ISO string (optional for updates)
  notes?: string;
}

/**
 * Input DTO for updating task status
 */
export interface IUpdateTaskStatusDTO {
  status: 'Scheduled' | 'InProgress' | 'Completed' | 'Cancelled' | 'Suspended';
  endTime?: string; // ISO string, required when status is 'Completed'
}

