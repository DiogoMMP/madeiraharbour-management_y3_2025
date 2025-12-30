/**
 * Persistence interface for ComplementaryTaskRecord
 */
export interface IComplementaryTaskRecordPersistence {
  domainId: string;
  taskCategoryId: string;
  vveId: string;
  createdBy: string;
  assignedStaff: string[];
  startTime: string; // ISO string
  endTime?: string;  // ISO string
  status: string;
  executionMode: string;
  notes?: string;
  createdAt: Date;
  updatedAt: Date;
}

