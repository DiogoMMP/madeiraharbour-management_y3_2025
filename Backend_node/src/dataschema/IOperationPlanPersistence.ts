/**
 * Data schema interface representing how OperationPlan is persisted in MongoDB.
 */
export interface IOperationPersistence {
  imo: string;
  timeWindow: {
    startHour: number;
    endHour: number;
  };
  assignedResource: {
    resourceId: string;
    type: string;
    quantity: number;
  };
}

export interface IOperationPlanPersistence {
  _id: string;
  domainId: string;
  day: {
    day: number;
    month: number;
    year: number;
  };
  author: string;
  algorithm: string;
  operations: IOperationPersistence[];
  createdAt: {
    day: number;
    month: number;
    year: number;
  };
}

