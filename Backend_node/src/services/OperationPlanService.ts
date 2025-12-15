import { Service, Inject } from 'typedi';
import type IOperationPlanService from './IServices/IOperationPlanService.js';
import type IOperationPlanRepo from './IRepos/IOperationPlanRepo.js';
import { OperationPlanMap } from '../mappers/OperationPlanMap.js';
import type IOperationPlanDTO from '../dto/IOperationPlanDTO.js';
import { Result } from '../core/logic/Result.js';

/**
 * Service implementation for OperationPlan operations.
 * Handles business logic for creating, retrieving, and managing Operation Plans.
 */
@Service()
export default class OperationPlanService implements IOperationPlanService {
  constructor(
    @Inject('OperationPlanRepo') private operationPlanRepo: IOperationPlanRepo,
    @Inject('logger') private logger: any
  ) {}

  /**
   * Creates and saves an OperationPlan.
   * The ID is auto-generated incrementally (OP-1, OP-2, etc.).
   */
  public async createOperationPlan(operationPlanDTO: IOperationPlanDTO): Promise<Result<IOperationPlanDTO>> {
    try {
      this.logger.silly('Creating OperationPlan');

      // Convert DTO to domain (ID will be replaced by repo with incremental ID)
      const operationPlanOrNull = OperationPlanMap.toDomainFromDTO(operationPlanDTO);
      if (operationPlanOrNull === null) {
        return Result.fail<IOperationPlanDTO>('Failed to create OperationPlan from DTO');
      }

      // Save to repository (repo will generate incremental ID like OP-1, OP-2, etc.)
      const savedOperationPlan = await this.operationPlanRepo.save(operationPlanOrNull);

      // Convert back to DTO
      const operationPlanDTOResult = OperationPlanMap.toDTO(savedOperationPlan);
      this.logger.silly('OperationPlan created successfully with ID: %s', savedOperationPlan.id.toString());

      return Result.ok<IOperationPlanDTO>(operationPlanDTOResult);
    } catch (e) {
      this.logger.error('Error creating OperationPlan: %o', e);
      const errorMessage = e instanceof Error ? e.message : 'Error creating OperationPlan';
      return Result.fail<IOperationPlanDTO>(errorMessage);
    }
  }

  /**
   * Gets an OperationPlan by ID.
   */
  public async getOperationPlanById(id: string): Promise<Result<IOperationPlanDTO>> {
    try {
      this.logger.silly('Getting OperationPlan by ID: %s', id);

      const operationPlan = await this.operationPlanRepo.findById(id);
      if (operationPlan === null) {
        return Result.fail<IOperationPlanDTO>(`OperationPlan not found with id=${id}`);
      }

      const dto = OperationPlanMap.toDTO(operationPlan);
      return Result.ok<IOperationPlanDTO>(dto);
    } catch (e) {
      this.logger.error('Error getting OperationPlan: %o', e);
      const errorMessage = e instanceof Error ? e.message : 'Error getting OperationPlan';
      return Result.fail<IOperationPlanDTO>(errorMessage);
    }
  }

  /**
   * Gets all OperationPlans.
   */
  public async getAllOperationPlans(): Promise<Result<IOperationPlanDTO[]>> {
    try {
      this.logger.silly('Getting all OperationPlans');

      const operationPlans = await this.operationPlanRepo.findAll();
      const dtos = operationPlans.map(op => OperationPlanMap.toDTO(op));

      return Result.ok<IOperationPlanDTO[]>(dtos);
    } catch (e) {
      this.logger.error('Error getting all OperationPlans: %o', e);
      const errorMessage = e instanceof Error ? e.message : 'Error getting OperationPlans';
      return Result.fail<IOperationPlanDTO[]>(errorMessage);
    }
  }
}
