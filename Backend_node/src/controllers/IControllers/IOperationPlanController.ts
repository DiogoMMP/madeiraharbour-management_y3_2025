import type { Request, Response, NextFunction } from 'express';

/**
 * Controller interface for OperationPlan endpoints.
 */
export default interface IOperationPlanController {
  /**
   * Creates a new OperationPlan.
   */
  createOperationPlan(req: Request, res: Response, next: NextFunction): Promise<Response | void>;
}

