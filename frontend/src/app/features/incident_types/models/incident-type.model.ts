export interface IncidentTypeModel {
  id: string;
  name: string;
  description: string;
  severityLevel: string;
  // Level is calculated from parent reference: if null, level 1.
  level: number;
  parentIncidentType?: {
    parentIncidentTypeId: string;
    level: number;
  } | null;
  // For UI recursion
  children?: IncidentTypeModel[];
  isExpanded?: boolean;
}

export enum SeverityLevel {
  MINOR = 'Minor',
  MAJOR = 'Major',
  CRITICAL = 'Critical'
}
