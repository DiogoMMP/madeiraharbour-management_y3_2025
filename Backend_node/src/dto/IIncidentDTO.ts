/**
 * Data Transfer Object for Incident API exchange
 */
export interface IIncidentDTO {
    /** Domain ID (e.g., INC-2025-12345) */
    id: string;
    /** Reference to an Incident Type domain id (e.g., T-INC001) */
    incidentTypeId: string;
    /** ISO string representing the incident start time */
    startTime: string; // ISO Date string
    /** ISO string representing the incident end time (if resolved) */
    endTime?: string;  // ISO Date string
    /** Severity level */
    severity: 'Minor' | 'Major' | 'Critical';
    /** Free-text description */
    description: string;
    /** Creator user id */
    creatorId: string; // renamed from userId to creatorId
    /** List of affected VVE ids */
    affectedVves: string[]; // List of VVE IDs (e.g. 'VVE-00001')
    /** Duration in minutes, computed on resolution */
    duration?: number; // Duration in minutes, computed if resolved
    /** Incident status */
    status: 'Active' | 'Resolved';
}
