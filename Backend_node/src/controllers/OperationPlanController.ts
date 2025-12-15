import type { Request, Response, NextFunction } from 'express';
import { Service, Inject } from 'typedi';
import type IOperationPlanService from '../services/IServices/IOperationPlanService.js';
import type IOperationPlanDTO from '../dto/IOperationPlanDTO.js';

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
}

