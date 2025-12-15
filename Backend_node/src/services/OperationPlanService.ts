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
   */
  public async createOperationPlan(operationPlanDTO: IOperationPlanDTO): Promise<Result<IOperationPlanDTO>> {
    try {
      this.logger.silly('Creating OperationPlan');

      // Convert DTO to domain
      const operationPlanOrNull = OperationPlanMap.toDomainFromDTO(operationPlanDTO);
      if (operationPlanOrNull === null) {
        return Result.fail<IOperationPlanDTO>('Failed to create OperationPlan from DTO');
      }

      // Check if already exists
      const exists = await this.operationPlanRepo.exists(operationPlanOrNull.id.toString());
      if (exists) {
        return Result.fail<IOperationPlanDTO>('OperationPlan already exists with id=' + operationPlanOrNull.id.toString());
      }

      // Save to repository
      const savedOperationPlan = await this.operationPlanRepo.save(operationPlanOrNull);

      // Convert back to DTO
      const operationPlanDTOResult = OperationPlanMap.toDTO(savedOperationPlan);
      this.logger.silly('OperationPlan created successfully');

      return Result.ok<IOperationPlanDTO>(operationPlanDTOResult);
    } catch (e) {
      this.logger.error('Error creating OperationPlan: %o', e);
      const errorMessage = e instanceof Error ? e.message : 'Error creating OperationPlan';
      return Result.fail<IOperationPlanDTO>(errorMessage);
    }
  }

}

