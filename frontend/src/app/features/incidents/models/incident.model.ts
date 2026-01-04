/**
 * Domain model for Incident
 */
export interface IncidentModel {
  id: string;
  incidentTypeId: string;
  startTime: string; // ISO Date string
  endTime?: string; // ISO Date string
  severity: SeverityLevel;
  description: string;
  creatorId: string;
  affectedVves: string[];
  duration?: number; // Duration in minutes, computed when resolved
  status: IncidentStatus;
}

export enum SeverityLevel {
  MINOR = 'Minor',
  MAJOR = 'Major',
  CRITICAL = 'Critical'
}

export enum IncidentStatus {
  ACTIVE = 'Active',
  RESOLVED = 'Resolved'
}

