/**
 * Task Duration model
 */
export interface TaskDuration {
  duration: number;
  unit: string; // e.g., 'minutes', 'hours'
}

/**
 * Complementary Task Category model
 */
export interface ComplementaryTaskCategory {
  id?: string; // Auto-generated (CTC###)
  name: string;
  description: string;
  duration?: TaskDuration | null;
}

/**
 * Input DTO for creating/updating categories
 */
export interface ComplementaryTaskCategoryInputDTO {
  name: string;
  description: string;
  duration?: TaskDuration | null;
}

