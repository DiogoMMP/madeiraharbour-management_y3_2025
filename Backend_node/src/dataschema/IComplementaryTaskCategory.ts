/**
 * Data schema interface for Task Duration persistence.
 */
export interface ITaskDurationPersistence {
    duration: number;
    unit: string;
}

/**
 * Data schema interface for Complementary Task Category persistence.
 */
export interface IComplementaryTaskCategoryPersistence {
    _id: string;
    domainId: string;
    name: string;
    description: string;
    duration?: ITaskDurationPersistence;
}

