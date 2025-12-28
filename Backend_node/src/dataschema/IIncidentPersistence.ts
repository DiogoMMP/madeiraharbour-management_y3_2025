export interface IIncidentPersistence {
  domainId: string;
  incidentTypeId: string;
  startTime: Date;
  endTime?: Date;
  severity: string;
  description: string;
  userId: string;
  affectedVves: string[];
  duration?: number;
  status: string;
}
