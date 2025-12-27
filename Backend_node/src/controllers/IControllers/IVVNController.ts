import type { Request, Response, NextFunction } from 'express';

/**
 * Controller interface for VVN (Vessel Visit Notification) endpoints.
 */
export default interface IVVNController {
  /**
   * GET /api/vvns
   * Gets all VVNs from the main backend API.
   */
  getAllVVNs(req: Request, res: Response, next: NextFunction): Promise<Response | void>;
  
  /**
   * GET /api/vvns/approved
   * Gets all approved VVNs from the main backend API.
   */
  getApprovedVVNs(req: Request, res: Response, next: NextFunction): Promise<Response | void>;

  /**
   * GET /api/vvns/without-plan
   * Gets all VVN IDs that do NOT have an Operation Plan.
   */
  getVVNsWithoutOperationPlan(req: Request, res: Response, next: NextFunction): Promise<Response | void>;

  /**
   * GET /api/vvns/without-plan/day?day=17&month=12&year=2025
   * Gets VVN IDs that do NOT have an Operation Plan for a specific day.
   */
  getVVNsWithoutOperationPlanByDay(req: Request, res: Response, next: NextFunction): Promise<Response | void>;

  /**
   * POST /api/vvns/regenerate-plans
   * Body: { day: number, month: number, year: number, author: string, algorithm: string }
   * Regenerates all Operation Plans for a specific day (US 4.1.5).
   * WARNING: This will DELETE all existing plans for that day and create new ones.
   * Automatically fetches all VVNs for the specified day.
   */
  regeneratePlansForDay(req: Request, res: Response, next: NextFunction): Promise<Response | void>;
}

