import type { OperationPlan } from "../../domain/OperationPlan/Entities/OperationPlan.js";
import type { DateVO } from "../../domain/Shared/Date.js";

/**
 * Repository interface for OperationPlan aggregate.
 */
export default interface IOperationPlanRepo {
  /**
   * Saves an OperationPlan to the database.
   * If it already exists, updates it; otherwise, creates a new record.
   * @param operationPlan - The OperationPlan to save.
   * @returns The saved OperationPlan.
   */
  save(operationPlan: OperationPlan): Promise<OperationPlan>;

  /**
   * Checks if an OperationPlan exists by its ID.
   * @param id - The OperationPlan ID (string or domain ID).
   * @returns True if the plan exists, false otherwise.
   */
  exists(id: string): Promise<boolean>;
}


