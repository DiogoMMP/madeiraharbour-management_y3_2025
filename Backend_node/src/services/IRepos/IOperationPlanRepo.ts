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
}
