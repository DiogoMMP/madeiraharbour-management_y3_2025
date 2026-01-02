/**
 * Model for Complementary Task Record
 */
export interface ComplementaryTaskRecord {
  taskRecordId: string;
  taskCategoryId: string;
  vveId: string;
  createdBy: string;
  assignedStaff: string[];
  startTime: string; // ISO string (required)
  endTime: string;   // ISO string (required)
  status: TaskStatus;
  executionMode: TaskExecutionMode;
  notes?: string;
  durationMinutes?: number | null;
  blocksCargoOperations: boolean;
  createdAt: string;
  updatedAt: string;
}

/**
 * Task Status enum
 */
export enum TaskStatus {
  Scheduled = 'Scheduled',
  InProgress = 'InProgress',
  Completed = 'Completed',
  Cancelled = 'Cancelled',
  Suspended = 'Suspended'
}

/**
 * Task Execution Mode enum
 */
export enum TaskExecutionMode {
  Parallel = 'Parallel',
  Blocking = 'Blocking'
}

/**
 * DTO for creating a task
 */
export interface CreateComplementaryTaskDTO {
  taskCategoryId: string;
  vveId: string;
  createdBy: string;
  assignedStaff: string[];
  startTime: string;      // ISO string (required)
  endTime: string;        // ISO string (required - not optional anymore)
  executionMode: TaskExecutionMode;
  notes?: string;
}

/**
 * DTO for updating a task
 * Allows editing: assignedStaff, startTime, endTime, notes
 */
export interface UpdateComplementaryTaskDTO {
  assignedStaff?: string[];
  startTime?: string;  // ISO string - editable
  endTime?: string;    // ISO string - editable
  notes?: string;
}

/**
 * DTO for updating task status
 */
export interface UpdateTaskStatusDTO {
  status: TaskStatus;
  endTime?: string;
}

