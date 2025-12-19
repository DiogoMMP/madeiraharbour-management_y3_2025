/**
 * Data schema interface for a dock in persistence.
 */
export interface IDockPersistence {
  dockId: string;
}

/**
 * Data schema interface for a resource in persistence.
 */
export interface IResourcePersistence {
  resourceId: string;
  dockId: string;
  assignedStaffId: string | null;
}

/**
 * Data schema interface for a staff member in persistence.
 */
export interface IStaffPersistence {
  staffId: string;
  dockId: string;
  assignedResourceId: string | null;
}

/**
 * Data schema interface for an operation in persistence.
 * Operations are ordered: Preparing -> Unloading -> Loading
 */
export interface IOperationPersistence {
  imo: string;
  operationType: string; // 'Preparing' | 'Unloading' | 'Loading'
  dockId: string;
  timeWindow: {
    startHour: number;
    endHour: number;
  };
  assignedResourceId: string;
  assignedStaffId: string;
}

/**
 * Data schema interface representing how OperationPlan is persisted in MongoDB.
 */
export interface IOperationPlanPersistence {
  _id: string;
  domainId: string;
  imo: string;
  day: {
    day: number;
    month: number;
    year: number;
  };
  author: string;
  algorithm: string;
  docks: IDockPersistence[];
  resources: IResourcePersistence[];
  staff: IStaffPersistence[];
  operations: IOperationPersistence[];
  createdAt: {
    day: number;
    month: number;
    year: number;
  };
  changeLogs?: IChangeLogPersistence[];
  groupId?: string;
}

/**
 * Data schema interface for a change log in persistence.
 */
export interface IChangeLogPersistence {
  date: { day: number; month: number; year: number };
  author: string;
  reason: string;
}
