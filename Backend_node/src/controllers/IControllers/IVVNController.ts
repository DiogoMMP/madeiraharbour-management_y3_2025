import type { Request, Response, NextFunction } from 'express';

/**
 * Controller interface for VVN (Vessel Visit Notification) endpoints.
 */
export default interface IVVNController {
  /**
   * Gets all VVNs from the main backend API.
   * GET /api/vvns
   */
  getAllVVNs(req: Request, res: Response, next: NextFunction): Promise<Response | void>;

  /**
   * Gets VVNs for a specific day.
   * GET /api/vvns/day?day=17&month=12&year=2025
   */
  getVVNsByDay(req: Request, res: Response, next: NextFunction): Promise<Response | void>;

  /**
   * Gets all VVN IDs that do NOT have an Operation Plan.
   * GET /api/vvns/without-plan
   */
  getVVNsWithoutOperationPlan(req: Request, res: Response, next: NextFunction): Promise<Response | void>;

  /**
   * Gets VVN IDs that do NOT have an Operation Plan for a specific day.
   * GET /api/vvns/without-plan/day?day=17&month=12&year=2025
   */
  getVVNsWithoutOperationPlanByDay(req: Request, res: Response, next: NextFunction): Promise<Response | void>;
}

