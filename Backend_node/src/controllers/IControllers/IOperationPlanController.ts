import type { Request, Response, NextFunction } from 'express';

/**
 * Controller interface for OperationPlan endpoints.
 */
export default interface IOperationPlanController {
  /**
   * Creates a new OperationPlan.
   * ID is auto-generated incrementally (OP-1, OP-2, etc.).
   */
  createOperationPlan(req: Request, res: Response, next: NextFunction): Promise<Response | void>;

  /**
   * Gets an OperationPlan by ID.
   */
  getOperationPlanById(req: Request, res: Response, next: NextFunction): Promise<Response | void>;

  /**
   * Gets all OperationPlans.
   */
  getAllOperationPlans(req: Request, res: Response, next: NextFunction): Promise<Response | void>;
}
