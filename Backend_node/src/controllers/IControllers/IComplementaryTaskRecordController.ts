import type { Request, Response, NextFunction } from 'express';

/**
 * Controller interface for ComplementaryTaskRecord endpoints
 */
export default interface IComplementaryTaskRecordController {
  /**
   * POST /complementary-tasks
   * Creates a new ComplementaryTaskRecord
   */
  createTask(req: Request, res: Response, next: NextFunction): Promise<Response | void>;

  /**
   * GET /complementary-tasks
   * Gets all ComplementaryTaskRecords with optional filters
   */
  getAllTasks(req: Request, res: Response, next: NextFunction): Promise<Response | void>;

  /**
   * GET /complementary-tasks/:id
   * Gets a specific ComplementaryTaskRecord by ID
   */
  getTaskById(req: Request, res: Response, next: NextFunction): Promise<Response | void>;

  /**
   * GET /complementary-tasks/vve/:vveId
   * Gets all ComplementaryTaskRecords for a specific VVE
   */
  getTasksByVVE(req: Request, res: Response, next: NextFunction): Promise<Response | void>;

  /**
   * GET /complementary-tasks/category/:categoryId
   * Gets all ComplementaryTaskRecords for a specific category
   */
  getTasksByCategory(req: Request, res: Response, next: NextFunction): Promise<Response | void>;

  /**
   * GET /complementary-tasks/blocking/active
   * Gets all active blocking tasks
   */
  getActiveBlockingTasks(req: Request, res: Response, next: NextFunction): Promise<Response | void>;

  /**
   * PUT /complementary-tasks/:id
   * Updates a ComplementaryTaskRecord
   */
  updateTask(req: Request, res: Response, next: NextFunction): Promise<Response | void>;

  /**
   * PATCH /complementary-tasks/:id/status
   * Updates task status
   */
  updateTaskStatus(req: Request, res: Response, next: NextFunction): Promise<Response | void>;

  /**
   * POST /complementary-tasks/:id/cancel
   * Cancel a task (sets status to Cancelled)
   */
  cancelTask(req: Request, res: Response, next: NextFunction): Promise<Response | void>;

  /**
   * DELETE /complementary-tasks/:id
   * Deletes a ComplementaryTaskRecord
   */
  deleteTask(req: Request, res: Response, next: NextFunction): Promise<Response | void>;
}

