import type { OperationPlan } from "../../domain/OperationPlan/Entities/OperationPlan.js";

/**
 * Repository interface for OperationPlan aggregate.
 */
export default interface IOperationPlanRepo {
  /**
   * Saves an OperationPlan to the database.
   * If it already exists, updates it; otherwise, creates a new record with incremental ID (OP-1, OP-2, etc.).
   * @param operationPlan - The OperationPlan to save.
   * @returns The saved OperationPlan with the assigned incremental ID.
   */
  save(operationPlan: OperationPlan): Promise<OperationPlan>;

  /**
   * Checks if an OperationPlan exists by its ID.
   * @param id - The OperationPlan ID (e.g., "OP-1").
   * @returns True if the plan exists, false otherwise.
   */
  exists(id: string): Promise<boolean>;

  /**
   * Finds an OperationPlan by its domain ID.
   * @param id - The OperationPlan domain ID (e.g., "OP-1").
   * @returns The OperationPlan or null if not found.
   */
  findById(id: string): Promise<OperationPlan | null>;

  /**
   * Finds all OperationPlans.
   * @returns Array of all OperationPlans.
   */
  findAll(): Promise<OperationPlan[]>;

  /**
   * Finds OperationPlans within a specific date range.
   * @param startDate - The start date of the range.
   * @param endDate - The end date of the range (optional).
   * @returns Array of OperationPlans within the date range.
   */
  findByDateRange(
    startDate: Date,
    endDate?: Date
  ): Promise<OperationPlan[]>;

  /**
   * Finds OperationPlans for a specific VVN (IMO number).
   * @param vvnImo - The VVN's IMO number.
   * @returns Array of OperationPlans for that VVN.
   */
  findByIMO(vvnImo: string): Promise<OperationPlan[]>;

  /**
   * Finds OperationPlans for a specific day (US 4.1.5).
   * @param day - Day of month (1-31).
   * @param month - Month (1-12).
   * @param year - Year (e.g., 2025).
   * @returns Array of OperationPlans for that day.
   */
  findByDay(day: number, month: number, year: number): Promise<OperationPlan[]>;

  /**
   * Deletes all OperationPlans for a specific day (US 4.1.5).
   * Used when regenerating plans for a day.
   * @param day - Day of month (1-31).
   * @param month - Month (1-12).
   * @param year - Year (e.g., 2025).
   * @returns Number of deleted plans.
   */
  deleteByDay(day: number, month: number, year: number): Promise<number>;

  /**
   * Deletes all OperationPlans for a specific day and dock.
   * Used when regenerating plans for a day/dock combination.
   * @param day - Day of month (1-31).
   * @param month - Month (1-12).
   * @param year - Year (e.g., 2025).
   * @param dockId - The dock ID to filter by.
   * @returns Number of deleted plans.
   */
  deleteByDayAndDock(day: number, month: number, year: number, dockId: string): Promise<number>;

  /**
   * Saves multiple OperationPlans and assigns them a shared groupId.
   * If groupId is not provided, repository will compute the next incremental group id (GP-1, GP-2, ...).
   */
  saveManyWithGroup(operationPlans: OperationPlan[], groupId?: string): Promise<OperationPlan[]>;

    /**
     * Gets all distinct IMO numbers from all operation plans.
     * @returns Array of unique IMO numbers that have operation plans.
     */
    findAllDistinctIMOs(): Promise<string[]>;
}
