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
   * Gets VeVN IDs that do NOT have an Opration Plan for a specific day.
   * @param day - Day of month (1-31).
   * @param month - Month (1-12).
   * @param year - Year (e.g., 2025).
   * @returns Result containing array of vvnIds without operation plans for that day.
   */
  getVVNsWithoutOperationPlanByDay(day: number, month: number, year: number): Promise<Result<string[]>>;

  /**
   * Regenerates all Operation Plans for a specific day (US 4.1.5).
   * WARNING: This will DELETE all existing plans for that day and create new ones.
   * Calls the DockingSchedule API from the main backend to generate optimized plans.
   * Automatically fetches all VVNs for the specified day.
   * @param day - The target day for plan regeneration.
   * @param author - The user requesting the regeneration.
   * @param algorithm - The algorithm to use (greedy, bruteforce, genetic, auto).
   * @param dockId - The dock ID to use (optional, defaults to 'D00001').
   * @param craneIds - Array of crane IDs to use (optional).
   * @param staffIds - Array of staff IDs to use (optional).
   * @returns Result containing the regenerated OperationPlan DTOs.
   */
  regeneratePlansForDay(
    day: { day: number; month: number; year: number },
    author: string,
    algorithm: string,
    dockId?: string,
    craneIds?: string[],
    staffIds?: string[]
  ): Promise<Result<IOperationPlanDTO[]>>;
}

