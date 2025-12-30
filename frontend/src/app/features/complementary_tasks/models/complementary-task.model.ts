/**
 * Model for Complementary Task Record
 */
export interface ComplementaryTaskRecord {
  taskRecordId: string;
  taskCategoryId: string;
  vveId: string;
  createdBy: string;
  assignedStaff: string[];
  startTime: string; // ISO string
  endTime?: string;  // ISO string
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
  startTime: string;
  executionMode: TaskExecutionMode;
  notes?: string;
}

/**
 * DTO for updating a task
 */
export interface UpdateComplementaryTaskDTO {
  assignedStaff?: string[];
  notes?: string;
}

/**
 * DTO for updating task status
 */
export interface UpdateTaskStatusDTO {
  status: TaskStatus;
  endTime?: string;
}

