import { Result } from "../../core/logic/Result.js";
import type { IVVNDTO } from "../../dto/IVVNDTO.js";
import type IOperationPlanDTO from "../../dto/IOperationPlanDTO.js";

/**
 * Service interface for VVN (Vessel Visit Notification) operations.
 */
export default interface IVVNService {
  /**
   * Gets all VVNs from the main backend API.
   * @returns Result containing array of all VVN DTOs.
   */
  getAllVVNs(): Promise<Result<IVVNDTO[]>>;

  /**
   * Gets all approved VVNs from the main backend API.
   * @returns Result containing array of approved VVN DTOs.
   */
  getApprovedVVNs(): Promise<Result<IVVNDTO[]>>;

  /**
   * Gets all VVN IDs that do NOT have an Operation Plan.
   * @returns Result containing array of vvnIds without operation plans.
   */
  getVVNsWithoutOperationPlan(): Promise<Result<string[]>>;

  /**
   * Gets all VVNs for a specific day.
   * @param day - Day of month (1-31).
   * @param month - Month (1-12).
   * @param year - Year (e.g., 2025).
   * @returns Result containing array of VVN DTOs for that day.
   */
  getVVNsByDay(day: number, month: number, year: number): Promise<Result<IVVNDTO[]>>;

  /**
   * Gets VVN IDs that do NOT have an Operation Plan for a specific day.
   * @param day - Day of month (1-31).
   * @param month - Month (1-12).
   * @param year - Year (e.g., 2025).
   * @returns Result containing array of vvnIds without operation plans for that day.
   */
  getVVNsWithoutOperationPlanByDay(day: number, month: number, year: number): Promise<Result<string[]>>;

  /**
   * Checks if the number of VVNs for a specific day and dock is greater than the number of VVNs without operation plans.
   * If true, deletes all operation plans for that day and dock.
   * @param day - Day of month (1-31).
   * @param month - Month (1-12).
   * @param year - Year (e.g., 2025).
   * @param dockId - The dock ID to filter by.
   * @returns Result containing number of deleted operation plans, or 0 if no deletion occurred.
   */
  checkAndCleanupOperationPlans(day: number, month: number, year: number, dockId: string): Promise<Result<{ deleted: number; message: string }>>;
}
