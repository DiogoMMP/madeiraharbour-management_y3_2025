import type { Request, Response, NextFunction } from 'express';

/**
 * Controller interface for OperationPlan endpoints.
 */
export default interface IOperationPlanController {
  /**
   * Creates new OperationPlans in a single request.
   * Request body expected: { plans: IOperationPlanDTO[], author?: string, ... }
   * The controller must:
   *  - Generate a new incremental group id (e.g. "GP-1", "GP-2", ...).
   *  - Associate that group id to every created OperationPlan.
   *  - Generate individual operation IDs incrementally (OP-1, OP-2...).
   *  - Persist the plans and return the created items and the generated group id.
   * Response should include the generated groupId and the created plans.
   */
  createOperationPlans(req: Request, res: Response, next: NextFunction): Promise<Response | void>;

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
   * Gets OperationPlans for a specific day (US 4.1.5).
   * Query params: day, month, year
   */
  getOperationPlansByDay(req: Request, res: Response, next: NextFunction): Promise<Response | void>;

  /**
   * Gets VVNs (IMO numbers) that do not have an Operation Plan for a given day (US 4.1.5).
   * Query params: day, month, year
   * Body: { imos: string[] } - Array of all VVN IMO numbers for that day
   */
  getVvnsWithoutPlan(req: Request, res: Response, next: NextFunction): Promise<Response | void>;

  /**
   * Regenerates all Operation Plans for a specific day (US 4.1.5).
   * Body: { day, month, year, author, algorithm, cargoManifests: ICargoManifestDTO[] }
   * WARNING: Deletes all existing plans for that day
   */
  regeneratePlansForDay(req: Request, res: Response, next: NextFunction): Promise<Response | void>;

  /**
   * Updates an existing OperationPlan by ID. (US 4.1.2)
   * Body contains the updated OperationPlan DTO.
   * PUT /api/operationplans/:id
   */
  updateOperationPlan(req: Request, res: Response, next: NextFunction): Promise<Response | void>;
}
