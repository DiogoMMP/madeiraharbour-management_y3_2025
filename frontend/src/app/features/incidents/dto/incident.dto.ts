/**
 * Data Transfer Object for Incident
 */
export interface IncidentDto {
  id: string;
  incidentTypeId: string;
  startTime: string; // ISO Date string
  endTime?: string; // ISO Date string
  severity: 'Minor' | 'Major' | 'Critical';
  description: string;
  creatorId: string;
  affectedVves: string[];
  duration?: number; // Duration in minutes, computed when resolved
  status: 'Active' | 'Resolved';
}

/**
 * Input DTO for creating/updating incidents
 */
export interface IncidentInputDto {
  incidentTypeId: string;
  startTime: string; // ISO Date string
  endTime?: string; // ISO Date string
  severity: 'Minor' | 'Major' | 'Critical';
  description: string;
  affectedVves: string[];
  status?: 'Active' | 'Resolved';
}

