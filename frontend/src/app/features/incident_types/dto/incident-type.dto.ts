/**
 * Data Transfer Object for Parent Incident Type
 * Level is calculated automatically based on the parent's level
 */
export interface ParentIncidentTypeDTO {
    parentIncidentTypeId: string;
    level: number; // Read-only - calculated automatically (parent.level + 1)
}

/**
 * Data Transfer Object for Parent Incident Type (Input)
 * Used when creating/updating - only needs the parent ID
 */
export interface ParentIncidentTypeInputDTO {
    parentIncidentTypeId: string;
}

/**
 * Data Transfer Object for Incident Type
 */
export interface IncidentTypeDto {
    id?: string; // Optional - auto-generated on creation (T-INC###)
    name: string;
    description: string;
    parentIncidentType?: ParentIncidentTypeDTO | null;
    severityLevel: string;
}

/**
 * Data Transfer Object for Incident Type (Input)
 * Used when creating/updating
 */
export interface IncidentTypeInputDTO {
    name: string;
    description: string;
    parentIncidentType?: ParentIncidentTypeInputDTO | null;
    severityLevel: string;
}
