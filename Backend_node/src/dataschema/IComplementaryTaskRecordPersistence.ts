/**
 * Persistence interface for ComplementaryTaskRecord
 */
export interface IComplementaryTaskRecordPersistence {
  domainId: string;
  taskCategoryId: string;
  vveId: string;
  createdBy: string;
  assignedStaff: string[];
  startTime: string; // ISO string (required)
  endTime: string;   // ISO string (required)
  status: string;
  executionMode: string;
  notes?: string;
  createdAt: Date;
  updatedAt: Date;
}

