import { Result } from "../../core/logic/Result.js";
import type { IVVNDTO } from "../../dto/IVVNDTO.js";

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
   * Gets VVNs for a specific day.
   * @param day - Day of month (1-31).
   * @param month - Month (1-12).
   * @param year - Year (e.g., 2025).
   * @returns Result containing array of VVN DTOs for that day.
   */
  getVVNsWithoutOpPlanByDay(day: number, month: number, year: number): Promise<Result<IVVNDTO[]>>;

  /**
   * Gets all VVN IDs that do NOT have an Operation Plan.
   * @returns Result containing array of vvnIds without operation plans.
   */
  getVVNsWithoutOperationPlan(): Promise<Result<string[]>>;

  /**
   * Gets VVN IDs that do NOT have an Operation Plan for a specific day.
   * @param day - Day of month (1-31).
   * @param month - Month (1-12).
   * @param year - Year (e.g., 2025).
   * @returns Result containing array of vvnIds without operation plans for that day.
   */
  getVVNsWithoutOperationPlanByDay(day: number, month: number, year: number): Promise<Result<string[]>>;
}

