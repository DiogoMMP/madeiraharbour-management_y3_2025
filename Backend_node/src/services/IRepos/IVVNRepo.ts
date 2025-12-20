import type { IVVNDTO } from "../../dto/IVVNDTO.js";

/**
 * Repository interface for VVN (Vessel Visit Notification) operations.
 * This repository fetches VVN data from the main C# backend API.
 */
export default interface IVVNRepo {
  /**
   * Fetches all VVNs from the main backend API.
   * @returns Array of all VVN DTOs.
   */
  findAllVVN(): Promise<IVVNDTO[]>;

  /**
   * Fetches VVNs for a specific day from the main backend API.
   * @param day - Day of month (1-31).
   * @param month - Month (1-12).
   * @param year - Year (e.g., 2025).
   * @returns Array of VVN DTOs for that day.
   */
  findVVNByDay(day: number, month: number, year: number): Promise<IVVNDTO[]>;
}

