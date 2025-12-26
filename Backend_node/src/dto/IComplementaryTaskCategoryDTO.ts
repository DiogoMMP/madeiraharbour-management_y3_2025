/**
 * Data Transfer Object for Task Duration
 */
export interface ITaskDurationDTO {
    duration: number;
    unit: string;
}

/**
 * Data Transfer Object for Complementary Task Category
 */
export interface IComplementaryTaskCategoryDTO {
    id?: string; // Optional - auto-generated on creation (T-INC###)
    name: string;
    description: string;
    duration?: ITaskDurationDTO | null;
}

/**
 * Data Transfer Object for Complementary Task Category Input
 * Used when creating/updating
 */
export interface IComplementaryTaskCategoryInputDTO {
    name: string;
    description: string;
    duration?: ITaskDurationDTO | null;
}
