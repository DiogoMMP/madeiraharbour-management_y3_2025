import type { Request, Response, NextFunction } from 'express';
import { Service, Inject } from 'typedi';
import type IOperationPlanService from '../services/IServices/IOperationPlanService.js';
import type IOperationPlanController from './IControllers/IOperationPlanController.js';
import type IOperationPlanDTO from '../dto/IOperationPlanDTO.js';
import type { ICargoManifestDTO } from '../dto/IOperationPlanDTO.js';

/**
 * Controller for OperationPlan endpoints - US 4.1.2 & US 4.1.5
 * Handles storing operation plans in the OEM module
 */
@Service()
export default class OperationPlanController implements IOperationPlanController {
  constructor(
    @Inject('OperationPlanService') private operationPlanService: IOperationPlanService
  ) {}

  /**
   * POST /api/operationplans
   * Creates and stores an OperationPlan (US 4.1.2).
   * The plan is already generated, this just saves it in the database.
   * ID is auto-generated incrementally (OP-1, OP-2, etc.).
   */
  public async createOperationPlan(req: Request, res: Response, next: NextFunction): Promise<Response | void> {
    try {
      const operationPlanDTO = req.body as IOperationPlanDTO;
      const result = await this.operationPlanService.createOperationPlan(operationPlanDTO);

      if (result.isFailure) {
        return res.status(400).json({ error: result.error });
      }

      return res.status(201).json(result.getValue());
    } catch (e) {
      next(e);
    }
  }

  /**
   * Batch create: accepts an array of OperationPlanDTOs and saves them.
   * Generates a groupId (GP-1, GP-2, ...) and associates it to the response.
   */
  public async createOperationPlans(req: Request, res: Response, next: NextFunction): Promise<Response | void> {
    try {
      const body = req.body as any;
      const plans: IOperationPlanDTO[] = Array.isArray(body) ? body : body && Array.isArray(body.plans) ? body.plans : [];

      if (!Array.isArray(plans) || plans.length === 0) {
        return res.status(400).json({ error: 'Request body must be an array of operation plans or an object with a "plans" array' });
      }

      const result = await this.operationPlanService.createOperationPlans(plans);
      if (result.isFailure) {
        return res.status(400).json({ error: result.error });
      }

      const created = result.getValue();
      // Determine groupId from first plan if present
      const groupId = created?.[0]?.groupId;

      return res.status(201).json({ groupId, created });
    } catch (e) {
      next(e);
    }
  }

  /**
   * POST /api/operationplans/generate
   * Generates an OperationPlan DTO from cargo manifest data.
   * Creates operations in order: Preparing -> Unloading -> Loading
   * Returns the generated DTO without saving to database.
   */
  public async generateFromCargoManifest(req: Request, res: Response, next: NextFunction): Promise<Response | void> {
    try {
      const cargoManifestDTO = req.body as ICargoManifestDTO;
      const result = this.operationPlanService.generateFromCargoManifest(cargoManifestDTO);

      if (result.isFailure) {
        return res.status(400).json({ error: result.error });
      }

      return res.status(200).json(result.getValue());
    } catch (e) {
      next(e);
    }
  }

  /**
   * GET /api/operationplans/:id
   * Gets an OperationPlan by ID.
   */
  public async getOperationPlanById(req: Request, res: Response, next: NextFunction): Promise<Response | void> {
    try {
      const id = req.params.id;
      if (!id) {
        return res.status(400).json({ error: 'ID is required' });
      }
      const result = await this.operationPlanService.getOperationPlanById(id);

      if (result.isFailure) {
        return res.status(404).json({ error: result.error });
      }

      return res.status(200).json(result.getValue());
    } catch (e) {
      next(e);
    }
  }

  /**
   * GET /api/operationplans
   * Gets all OperationPlans.
   */
  public async getAllOperationPlans(req: Request, res: Response, next: NextFunction): Promise<Response | void> {
    try {
      const result = await this.operationPlanService.getAllOperationPlans();

      if (result.isFailure) {
        return res.status(500).json({ error: result.error });
      }

      return res.status(200).json(result.getValue());
    } catch (e) {
      next(e);
    }
  }

  /**
   * GET /api/operationplans/daterange?startDate=YYYY-MM-DD&endDate=YYYY-MM-DD
   * Gets OperationPlans within a specific date range.
   * @param req - The request object containing query parameters.
   * @param res - The response object to send data back to the client.
   * @param next - The next middleware function in the Express.js pipeline.
   * Gets OperationPlans within a specific date range.
   */
  public async getOperationPlansByDateRange(req: Request, res: Response, next: NextFunction): Promise<Response | void> {
    try {
      const startDateStr = req.query.startDate as string;
      const endDateStr = req.query.endDate as string | undefined;

      if (!startDateStr) {
        return res.status(400).json({ error: 'startDate query parameter is required' });
      }

      const startDate = new Date(startDateStr);
      if (isNaN(startDate.getTime())) {
        return res.status(400).json({ error: 'startDate must be a valid date in ISO format (YYYY-MM-DD)' });
      }

      let endDate: Date | undefined = undefined;
      if (endDateStr) {
        endDate = new Date(endDateStr);
        if (isNaN(endDate.getTime())) {
          return res.status(400).json({ error: 'endDate must be a valid date in ISO format (YYYY-MM-DD)' });
        }
      }

      const result = await this.operationPlanService.getOperationPlansByDateRange(startDate, endDate);

      if (result.isFailure) {
        return res.status(500).json({ error: result.error });
      }

      return res.status(200).json(result.getValue());
    } catch (e) {
      next(e);
    }
  }

  /**
   * GET /api/operationplans/vvn/:imo
   * Gets OperationPlans for a specific VVN (IMO number).
   * @param req - The request object containing route parameters.
   * @param res - The response object to send data back to the client.
   * @param next - The next middleware function in the Express.js pipeline.
   */
  public async getOperationPlansByVvnImo(req: Request, res: Response, next: NextFunction): Promise<Response | void> {
    try {
      const vvnImo = req.params.imo;
      if (!vvnImo) {
        return res.status(400).json({ error: 'VVN IMO number is required' });
      }

      // Validate IMO format: must be exactly 7 digits
      if (!/^\d{7}$/.test(vvnImo)) {
        return res.status(400).json({ error: 'IMO must be a 7-digit number' });
      }

      const result = await this.operationPlanService.getOperationPlansByVvnImo(vvnImo);

      if (result.isFailure) {
        return res.status(500).json({ error: result.error });
      }

      return res.status(200).json(result.getValue());
    } catch (e) {
      next(e);
    }
  }

  /**
   * GET /api/operationplans/vvn/:imo/daterange?startDate=YYYY-MM-DD&endDate=YYYY-MM-DD
   * Gets OperationPlans within a date range for a specific VVN (IMO number).
   * @param req - The request object containing route parameters and query parameters.
   * @param res - The response object to send data back to the client.
   * @param next - The next middleware function in the Express.js pipeline.
   */
  public async getOperationPlansByDateAndVvnImo(req: Request, res: Response, next: NextFunction): Promise<Response | void> {
    try {
      const vvnImo = req.params.imo;
      const startDateStr = req.query.startDate as string;
      const endDateStr = req.query.endDate as string | undefined;

      if (!vvnImo) {
        return res.status(400).json({ error: 'VVN IMO number is required' });
      }

      // Validate IMO format: must be exactly 7 digits
      if (!/^\d{7}$/.test(vvnImo)) {
        return res.status(400).json({ error: 'IMO must be a 7-digit number' });
      }

      if (!startDateStr) {
        return res.status(400).json({ error: 'startDate query parameter is required' });
      }

      const startDate = new Date(startDateStr);
      if (isNaN(startDate.getTime())) {
        return res.status(400).json({ error: 'startDate must be a valid date in ISO format (YYYY-MM-DD)' });
      }

      let endDate: Date | undefined = undefined;
      if (endDateStr) {
        endDate = new Date(endDateStr);
        if (isNaN(endDate.getTime())) {
          return res.status(400).json({ error: 'endDate must be a valid date in ISO format (YYYY-MM-DD)' });
        }
      }

      const result = await this.operationPlanService.getOperationPlansByDateAndVvnImo(vvnImo, startDate, endDate);

      if (result.isFailure) {
        return res.status(500).json({ error: result.error });
      }

      return res.status(200).json(result.getValue());
    } catch (e) {
      next(e);
    }
  }

  /**
   * PUT /api/operationplans/update/:id
   * Updates an existing OperationPlan (US 4.1.4).
   * Allows updating: day, docks, resources, staff, operations
   * Preserves: id, createdAt, original author, original algorithm
   * Logs changes with current user and reason.
   */
  public async updateOperationPlan(req: Request, res: Response, next: NextFunction): Promise<Response | void> {
    try {
      const id = req.params.id;
      const updateDTO = req.body as IOperationPlanDTO & { changeReason?: string };
      const changeReason = updateDTO.changeReason || (req.body && (req.body as any).changeReason);

      // Get the current user making the update (for change log)
      const currentUserId = (req as any).currentUser?.id || 'unknown';

      // Ensure id present
      if (!id) {
        return res.status(400).json({ error: 'ID is required' });
      }

      // Ensure changeReason is provided
      if (!changeReason || changeReason.trim() === '') {
        return res.status(400).json({ error: 'Change reason is required for updates' });
      }

      // Set the author field to current user (for change log tracking)
      // The service will preserve the original plan's author
      updateDTO.author = currentUserId;

      const result = await this.operationPlanService.updateOperationPlan(id, updateDTO, changeReason);

      if (result.isFailure) {
        return res.status(400).json({ error: result.error });
      }

      return res.status(200).json(result.getValue());
    } catch (e) {
      next(e);
    }
  }

  /**
   * GET /api/operationplans/day?day=17&month=12&year=2025
   * Gets OperationPlans for a specific day (US 4.1.5).
   */
  public async getOperationPlansByDay(req: Request, res: Response, next: NextFunction): Promise<Response | void> {
    try {
      const day = parseInt(req.query.day as string);
      const month = parseInt(req.query.month as string);
      const year = parseInt(req.query.year as string);

      if (isNaN(day) || isNaN(month) || isNaN(year)) {
        return res.status(400).json({ error: 'day, month, and year query parameters are required and must be numbers' });
      }

      if (day < 1 || day > 31 || month < 1 || month > 12 || year < 1900) {
        return res.status(400).json({ error: 'Invalid date values' });
      }

      const svc: any = this.operationPlanService;
      const result = await svc.getOperationPlansByDay({ day, month, year });

      if (result.isFailure) {
        return res.status(500).json({ error: result.error });
      }

      return res.status(200).json(result.getValue());
    } catch (e) {
      next(e);
    }
  }

  /**
   * POST /api/operationplans/missing?day=17&month=12&year=2025
   * Body: { imos: ["1234567", "7654321"] }
   * Gets VVNs (IMO numbers) that do not have an Operation Plan for a given day (US 4.1.5).
   */
  public async getVvnsWithoutPlan(req: Request, res: Response, next: NextFunction): Promise<Response | void> {
    try {
      const day = parseInt(req.query.day as string);
      const month = parseInt(req.query.month as string);
      const year = parseInt(req.query.year as string);

      if (isNaN(day) || isNaN(month) || isNaN(year)) {
        return res.status(400).json({ error: 'day, month, and year query parameters are required and must be numbers' });
      }

      if (day < 1 || day > 31 || month < 1 || month > 12 || year < 1900) {
        return res.status(400).json({ error: 'Invalid date values' });
      }

      const { imos } = req.body;
      if (!Array.isArray(imos)) {
        return res.status(400).json({ error: 'imos must be an array in request body' });
      }

      const svc: any = this.operationPlanService;
      const result = await svc.getVvnsWithoutPlan({ day, month, year }, imos);

      if (result.isFailure) {
        return res.status(500).json({ error: result.error });
      }

      return res.status(200).json({
        day,
        month,
        year,
        missingImos: result.getValue()
      });
    } catch (e) {
      next(e);
    }
  }

  /**
   * POST /api/operationplans/regenerate
   * Body: { day: number, month: number, year: number, author: string, algorithm: string, cargoManifests: ICargoManifestDTO[] }
   * Regenerates all Operation Plans for a specific day (US 4.1.5).
   * WARNING: This will DELETE all existing plans for that day and create new ones.
   */
  public async regeneratePlansForDay(req: Request, res: Response, next: NextFunction): Promise<Response | void> {
    try {
      const { day, month, year, author, algorithm, cargoManifests } = req.body;

      // Validation
      if (typeof day !== 'number' || typeof month !== 'number' || typeof year !== 'number') {
        return res.status(400).json({ error: 'day, month, and year must be numbers' });
      }

      if (day < 1 || day > 31 || month < 1 || month > 12 || year < 1900) {
        return res.status(400).json({ error: 'Invalid date values' });
      }

      if (!author || typeof author !== 'string' || author.trim().length === 0) {
        return res.status(400).json({ error: 'author is required and must be a non-empty string' });
      }

      if (!algorithm || typeof algorithm !== 'string' || algorithm.trim().length === 0) {
        return res.status(400).json({ error: 'algorithm is required and must be a non-empty string' });
      }

      if (!Array.isArray(cargoManifests) || cargoManifests.length === 0) {
        return res.status(400).json({ error: 'cargoManifests must be a non-empty array' });
      }

      const svc: any = this.operationPlanService;
      const result = await svc.regeneratePlansForDay(
        { day, month, year },
        author,
        algorithm,
        cargoManifests
      );

      if (result.isFailure) {
        return res.status(500).json({ error: result.error });
      }

      return res.status(200).json({
        message: 'Plans regenerated successfully',
        regeneratedPlans: result.getValue()
      });
    } catch (e) {
      next(e);
    }
  }
}
