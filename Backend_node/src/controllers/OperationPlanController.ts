import type { Request, Response, NextFunction } from 'express';
import { Service, Inject } from 'typedi';
import type IOperationPlanService from '../services/IServices/IOperationPlanService.js';
import type IOperationPlanDTO from '../dto/IOperationPlanDTO.js';
import type { ICargoManifestDTO } from '../dto/IOperationPlanDTO.js';

/**
 * Controller for OperationPlan endpoints - US 4.1.2
 * Handles storing operation plans in the OEM module
 */
@Service()
export default class OperationPlanController {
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
}

