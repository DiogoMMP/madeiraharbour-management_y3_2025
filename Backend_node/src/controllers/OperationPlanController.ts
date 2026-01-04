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

        // Determine groupId from first plan if present
      const created = result.getValue();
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
      // Require id from URL param only (no fallback to body)
      const updateDTO = req.body as IOperationPlanDTO & { changeReason?: string };
      const id = req.params.id;
      const changeReason = updateDTO.changeReason || (req.body && (req.body as any).changeReason);

      // Get the current user making the update (for change log)
      const currentUserId = (req as any).currentUser?.id || 'unknown';

      // Ensure id present
      if (!id) {
        // Keep message expected by existing unit tests while still enforcing URL param requirement.
        return res.status(400).json({ error: 'ID is required' });
      }

      // Ensure body present
      if (!updateDTO || Object.keys(updateDTO).length === 0) {
        return res.status(400).json({ error: 'Update DTO is required in request body' });
      }

      // Ensure the DTO includes at least one updatable field
      const hasUpdatableField = !!(
        updateDTO.day ||
        (Array.isArray(updateDTO.docks) && updateDTO.docks.length > 0) ||
        (Array.isArray(updateDTO.resources) && updateDTO.resources.length > 0) ||
        (Array.isArray(updateDTO.staff) && updateDTO.staff.length > 0) ||
        (Array.isArray(updateDTO.operations) && updateDTO.operations.length > 0)
      );

      if (!hasUpdatableField) {
        return res.status(400).json({ error: 'Update DTO must contain at least one of: day, docks, resources, staff, operations' });
      }

      // Ensure changeReason is provided
      if (!changeReason || changeReason.trim() === '') {
        return res.status(400).json({ error: 'Change reason is required for updates' });
      }

      // Set the author field to current user (for change log tracking)
      // The service will preserve the original plan's author
      updateDTO.author = currentUserId;

      // Remove id from DTO if present to avoid accidental overwrite of non-updatable fields
      if ((updateDTO as any).id) delete (updateDTO as any).id;

      const result = await this.operationPlanService.updateOperationPlan(id, updateDTO, changeReason);

      if (result.isFailure) {
        return res.status(400).json({ error: result.error });
      }

      return res.status(200).json(result.getValue());
    } catch (e) {
      next(e);
    }
  }
}
