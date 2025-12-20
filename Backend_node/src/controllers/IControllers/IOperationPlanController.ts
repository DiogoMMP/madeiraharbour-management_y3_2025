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
   * Gets OperationPlans within a specific date range.
   */
  getOperationPlansByDateRange(req: Request, res: Response, next: NextFunction): Promise<Response | void>;

  /**
   * Gets OperationPlans for a specific VVN (IMO number).
   */
  getOperationPlansByVvnImo(req: Request, res: Response, next: NextFunction): Promise<Response | void>;

  /**
   * Gets OperationPlans within a date range for a specific VVN (IMO number).
   */
  getOperationPlansByDateAndVvnImo(req: Request, res: Response, next: NextFunction): Promise<Response | void>;

  /**
   * Generates an OperationPlan DTO from cargo manifest data.
   * Returns the generated DTO without saving to database.
   */
  generateFromCargoManifest(req: Request, res: Response, next: NextFunction): Promise<Response | void>;
  
  /**
   * Regenerates all Operation Plans for a specific day (US 4.1.5).
   * Updates an existing OperationPlan by ID. (US 4.1.2)
   * Body contains the updated OperationPlan DTO.
   * PUT /api/operationplans/:id
   */
  updateOperationPlan(req: Request, res: Response, next: NextFunction): Promise<Response | void>;
}
