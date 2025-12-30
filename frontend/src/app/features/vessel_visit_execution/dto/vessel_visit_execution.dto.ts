/**
 * DTOs for Vessel Visit Execution operations
 */

/**
 * DTO for updating berth information
 */
export interface UpdateBerthInfoDTO {
  dockId?: string;
  actualArrive?: string; // ISO date-time string
  userId?: string;
  notes?: string;
}

