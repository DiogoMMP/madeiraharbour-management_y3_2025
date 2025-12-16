import { Service, Inject } from 'typedi';
import type IOperationPlanService from './IServices/IOperationPlanService.js';
import type IOperationPlanRepo from './IRepos/IOperationPlanRepo.js';
import { OperationPlanMap } from '../mappers/OperationPlanMap.js';
import type IOperationPlanDTO from '../dto/IOperationPlanDTO.js';
import type { ICargoManifestDTO, IOperationDTO } from '../dto/IOperationPlanDTO.js';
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

  /**
   * Generates an OperationPlan DTO from cargo manifest data.
   * Creates operations in order: Preparing -> Unloading -> Loading
   * Returns the generated DTO (does NOT save to database).
   */
  public generateFromCargoManifest(dto: ICargoManifestDTO): Result<IOperationPlanDTO> {
    this.logger.silly('Generating OperationPlan from cargo manifest for IMO: %s', dto.imo);

    // Validate input
    const validationResult = this.validateCargoManifest(dto);
    if (validationResult.isFailure) {
      return Result.fail<IOperationPlanDTO>(validationResult.error);
    }

    // Generate operations in order: Preparing -> Unloading -> Loading
    const operations = this.generateOperations(dto);

    // Get current date for createdAt
    const now = new Date();
    const createdAt = {
      day: now.getDate(),
      month: now.getMonth() + 1,
      year: now.getFullYear()
    };

    // Build the OperationPlanDTO
    const operationPlanDTO: IOperationPlanDTO = {
      imo: dto.imo,
      day: dto.day,
      author: dto.author,
      algorithm: dto.algorithm,
      docks: [{ dockId: dto.dockId }],
      resources: [{
        resourceId: dto.resourceId,
        dockId: dto.dockId,
        assignedStaffId: dto.staffId
      }],
      staff: [{
        staffId: dto.staffId,
        dockId: dto.dockId,
        assignedResourceId: dto.resourceId
      }],
      operations,
      createdAt
    };

    this.logger.silly('Generated %d operations for OperationPlan', operations.length);
    return Result.ok<IOperationPlanDTO>(operationPlanDTO);
  }

  /**
   * Validates the cargo manifest input.
   */
  private validateCargoManifest(dto: ICargoManifestDTO): Result<void> {
    // Validate IMO
    if (!dto.imo || !/^\d{7}$/.test(dto.imo)) {
      return Result.fail<void>('Invalid IMO format. Expected 7 digits.');
    }

    // Validate times - must be non-negative
    const preparingTime = dto.preparingTimeHours ?? 0;
    const unloadingTime = dto.unloadingTimeHours ?? 0;
    const loadingTime = dto.loadingTimeHours ?? 0;

    if (preparingTime < 0) {
      return Result.fail<void>('Preparing time cannot be negative');
    }
    if (unloadingTime < 0) {
      return Result.fail<void>('Unloading time cannot be negative');
    }
    if (loadingTime < 0) {
      return Result.fail<void>('Loading time cannot be negative');
    }

    // Total time must be greater than 0
    if (dto.totalTimeHours <= 0) {
      return Result.fail<void>('Total time must be greater than 0');
    }

    // At least one operation must have time > 0
    const sumOfTimes = preparingTime + unloadingTime + loadingTime;
    if (sumOfTimes === 0) {
      return Result.fail<void>('At least one operation must have time greater than 0');
    }

    // Sum of operation times must equal total time
    if (sumOfTimes !== dto.totalTimeHours) {
      return Result.fail<void>(`Sum of operation times (${sumOfTimes}) must equal total time (${dto.totalTimeHours})`);
    }

    // Validate start time
    if (dto.startHour < 1 || dto.startHour > 24) {
      return Result.fail<void>('Start hour must be between 1 and 24');
    }

    // Validate required fields
    if (!dto.dockId || dto.dockId.trim().length === 0) {
      return Result.fail<void>('Dock ID is required');
    }
    if (!dto.resourceId || dto.resourceId.trim().length === 0) {
      return Result.fail<void>('Resource ID is required');
    }
    if (!dto.staffId || dto.staffId.trim().length === 0) {
      return Result.fail<void>('Staff ID is required');
    }

    return Result.ok<void>();
  }

  /**
   * Generates operations in the correct order: Preparing -> Unloading -> Loading
   * Operations with time = 0 are not created
   */
  private generateOperations(dto: ICargoManifestDTO): IOperationDTO[] {
    const operations: IOperationDTO[] = [];
    let currentHour = dto.startHour;
    const preparingTime = dto.preparingTimeHours ?? 0;
    const unloadingTime = dto.unloadingTimeHours ?? 0;
    const loadingTime = dto.loadingTimeHours ?? 0;

    // 1. Preparing operation (only if time > 0)
    if (preparingTime > 0) {
      const endHour = currentHour + preparingTime;
      operations.push(this.createOperationDTO(
        dto.imo, 'Preparing', dto.dockId,
        currentHour, endHour,
        dto.resourceId, dto.staffId
      ));
      currentHour = endHour;
    }

    // 2. Unloading operation (only if time > 0)
    if (unloadingTime > 0) {
      const endHour = currentHour + unloadingTime;
      operations.push(this.createOperationDTO(
        dto.imo, 'Unloading', dto.dockId,
        currentHour, endHour,
        dto.resourceId, dto.staffId
      ));
      currentHour = endHour;
    }

    // 3. Loading operation (only if time > 0)
    if (loadingTime > 0) {
      const endHour = currentHour + loadingTime;
      operations.push(this.createOperationDTO(
        dto.imo, 'Loading', dto.dockId,
        currentHour, endHour,
        dto.resourceId, dto.staffId
      ));
    }

    return operations;
  }

  /**
   * Creates a single operation DTO.
   */
  private createOperationDTO(
    imo: string,
    operationType: 'Preparing' | 'Unloading' | 'Loading',
    dockId: string,
    startHour: number,
    endHour: number,
    resourceId: string,
    staffId: string
  ): IOperationDTO {
    return {
      imo,
      operationType,
      dockId,
      timeWindow: {
        startHour,
        endHour
      },
      assignedResourceId: resourceId,
      assignedStaffId: staffId
    };
  }
}
