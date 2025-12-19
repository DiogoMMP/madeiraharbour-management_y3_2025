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
   * Gets OperationPlans within a specific date range.
   * @param startDate - The start date of the range.
   * @param endDate - The end date of the range.
   * @returns Result containing array of OperationPlan DTOs within the date range.
   */
  public async getOperationPlansByDateRange(startDate: Date,
                               endDate?: Date):
      Promise<Result<IOperationPlanDTO[]>> {

    try {
      this.logger.silly('Getting OperationPlansByDateRange');

      const result = await this.operationPlanRepo.findByDateRange(startDate, endDate);
      const dtos = result.map(op => OperationPlanMap.toDTO(op));

      return Result.ok<IOperationPlanDTO[]>(dtos);
    } catch (e) {
      this.logger.error('Error getting OperationPlansByDateRange: %o', e);
      const errorMessage = e instanceof Error ? e.message : 'Error getting OperationPlansByDateRange';
      return Result.fail<IOperationPlanDTO[]>(errorMessage);
    }
  }

  /**
   * Gets OperationPlans for a specific VVN (IMO number).
   * @param vvnImo - The VVN's IMO number.
   * @return Result containing array of OperationPlans for that VVN.
   */
  public async getOperationPlansByVvnImo(vvnImo: string): Promise<Result<IOperationPlanDTO[]>> {
    try {
      this.logger.silly('Getting OperationPlansByVvnImo');

      const result = await this.operationPlanRepo.findByIMO(vvnImo);
      const dtos = result.map(op => OperationPlanMap.toDTO(op));

      return Result.ok<IOperationPlanDTO[]>(dtos);
    } catch (e) {
      this.logger.error('Error getting OperationPlansByVvnImo: %o', e);
      const errorMessage = e instanceof Error ? e.message : 'Error getting OperationPlansByVvnImo';
      return Result.fail<IOperationPlanDTO[]>(errorMessage);
    }
  }

  /**
   * Gets OperationPlans within a date range for a specific VVN (IMO number).
   * @param vvnImo - The VVN's IMO number.
   * @param startDate - The start date of the range.
   * @param endDate - The end date of the range.
   * @return Result containing array of OperationPlans for that VVN within the date range.
   */
  public async getOperationPlansByDateAndVvnImo(vvnImo: string,
                                                startDate: Date,
                                                endDate?: Date):
      Promise<Result<IOperationPlanDTO[]>> {

    try {
      this.logger.silly('Getting OperationPlansByDateAndVvnImo for IMO: %s, dateRange: %s to %s', vvnImo, startDate, endDate);

      // Get plans by IMO
      const plansByImo = await this.operationPlanRepo.findByIMO(vvnImo);
      this.logger.silly('Found %d plans for IMO %s', plansByImo.length, vvnImo);

      // Get plans by date range
      const plansByDateRange = await this.operationPlanRepo.findByDateRange(startDate, endDate);
      this.logger.silly('Found %d plans in date range', plansByDateRange.length);

      // Find intersection: plans that are in BOTH results (match both IMO AND date range)
      const plansByImoIds = new Set(plansByImo.map(p => p.id.toString()));
      const intersection = plansByDateRange.filter(p => plansByImoIds.has(p.id.toString()));

      this.logger.silly('Intersection contains %d plans', intersection.length);

      const dtos = intersection.map(op => OperationPlanMap.toDTO(op));

      return Result.ok<IOperationPlanDTO[]>(dtos);
    } catch (e) {
      this.logger.error('Error getting OperationPlansByDateAndVvnImo: %o', e);
      const errorMessage = e instanceof Error ? e.message : 'Error getting OperationPlansByDateAndVvnImo';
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

  /**
   * Gets OperationPlans for a specific day (US 4.1.5).
   */
  public async getOperationPlansByDay(day: { day: number; month: number; year: number }): Promise<Result<IOperationPlanDTO[]>> {
    try {
      this.logger.silly('Getting OperationPlans for day: %o', day);

      const operationPlans = await this.operationPlanRepo.findByDay(day.day, day.month, day.year);
      const dtos = operationPlans.map(op => OperationPlanMap.toDTO(op));

      return Result.ok<IOperationPlanDTO[]>(dtos);
    } catch (e) {
      this.logger.error('Error getting OperationPlans by day: %o', e);
      const errorMessage = e instanceof Error ? e.message : 'Error getting OperationPlans by day';
      return Result.fail<IOperationPlanDTO[]>(errorMessage);
    }
  }

  /**
   * Gets VVNs (IMO numbers) that do not have an Operation Plan for a given day (US 4.1.5).
   */
  public async getVvnsWithoutPlan(
    day: { day: number; month: number; year: number },
    allVvnImos: string[]
  ): Promise<Result<string[]>> {
    try {
      this.logger.silly('Getting VVNs without plan for day: %o', day);

      // Get all operation plans for that day
      const plansResult = await this.getOperationPlansByDay(day);
      if (plansResult.isFailure) {
        return Result.fail<string[]>(plansResult.error);
      }

      const plans = plansResult.getValue();

      // Extract IMOs that have plans
      const imosWithPlans = new Set(plans.map(p => p.imo));

      // Find IMOs without plans
      const imosWithoutPlans = allVvnImos.filter(imo => !imosWithPlans.has(imo));

      this.logger.silly('Found %d VVNs without plans', imosWithoutPlans.length);
      return Result.ok<string[]>(imosWithoutPlans);
    } catch (e) {
      this.logger.error('Error getting VVNs without plan: %o', e);
      const errorMessage = e instanceof Error ? e.message : 'Error getting VVNs without plan';
      return Result.fail<string[]>(errorMessage);
    }
  }

  /**
   * Regenerates all Operation Plans for a specific day (US 4.1.5).
   * WARNING: This will DELETE all existing plans for that day and create new ones.
   */
  public async regeneratePlansForDay(
    day: { day: number; month: number; year: number },
    author: string,
    algorithm: string,
    cargoManifests: ICargoManifestDTO[]
  ): Promise<Result<IOperationPlanDTO[]>> {
    try {
      this.logger.silly('Regenerating operation plans for day: %o', day);

      // Step 1: Delete all existing plans for this day
      const deletedCount = await this.operationPlanRepo.deleteByDay(day.day, day.month, day.year);
      this.logger.silly('Deleted %d existing plans', deletedCount);

      // Step 2: Generate and save new plans from cargo manifests
      const newPlans: IOperationPlanDTO[] = [];
      const errors: string[] = [];

      for (const manifest of cargoManifests) {
        // Ensure the manifest has the correct day, author, and algorithm
        const updatedManifest: ICargoManifestDTO = {
          ...manifest,
          day,
          author,
          algorithm
        };

        // Generate plan DTO from manifest
        const planResult = this.generateFromCargoManifest(updatedManifest);
        if (planResult.isFailure) {
          errors.push(`Failed to generate plan for IMO ${manifest.imo}: ${planResult.error}`);
          continue;
        }

        // Save the generated plan
        const saveResult = await this.createOperationPlan(planResult.getValue());
        if (saveResult.isFailure) {
          errors.push(`Failed to save plan for IMO ${manifest.imo}: ${saveResult.error}`);
          continue;
        }

        newPlans.push(saveResult.getValue());
      }

      // Return results with any errors
      if (errors.length > 0) {
        this.logger.warn('Some plans failed to regenerate: %o', errors);
        if (newPlans.length === 0) {
          return Result.fail<IOperationPlanDTO[]>(`Failed to regenerate all plans: ${errors.join('; ')}`);
        }
      }

      this.logger.silly('Successfully regenerated %d plans', newPlans.length);
      return Result.ok<IOperationPlanDTO[]>(newPlans);
    } catch (e) {
      this.logger.error('Error regenerating plans: %o', e);
      const errorMessage = e instanceof Error ? e.message : 'Error regenerating plans';
      return Result.fail<IOperationPlanDTO[]>(errorMessage);
    }
  }

  /**
   * Updates an existing OperationPlan.
   * Fetches the current plan, validates DTO mapping, detects conflicts with other plans for the same day/resources/staff,
   * appends a change log, saves via repo, and returns the updated DTO.
   *
   * Fields that CAN be updated:
   * - day (operation date)
   * - docks
   * - resources
   * - staff
   * - operations
   *
   * Fields that CANNOT be updated (preserved from existing):
   * - id (unique code)
   * - createdAt (original creation date)
   * - author (original creator)
   * - algorithm (original algorithm used)
   */
  public async updateOperationPlan(id: string, dto: IOperationPlanDTO, changeReason: string): Promise<Result<IOperationPlanDTO>> {
    try {
      this.logger.silly('Updating OperationPlan ID: %s', id);

      // Find existing plan
      const existing = await this.operationPlanRepo.findById(id);
      if (!existing) {
        return Result.fail<IOperationPlanDTO>(`OperationPlan not found with id=${id}`);
      }

      // Get existing DTO to preserve non-updatable fields
      const existingDTO = OperationPlanMap.toDTO(existing);

      // Create merged DTO: use updates for allowed fields, preserve original for non-updatable fields
      const mergedDTO: IOperationPlanDTO = {
        // Non-updatable fields (preserved from existing)
        id: existingDTO.id,
        imo: dto.imo || existingDTO.imo, // IMO can be updated (vessel change)
        author: existingDTO.author, // Original author cannot be changed
        algorithm: existingDTO.algorithm, // Original algorithm cannot be changed
        createdAt: existingDTO.createdAt, // Original creation date cannot be changed
        groupId: existingDTO.groupId, // Group ID cannot be changed (batch identity)

        // Updatable fields (from incoming DTO)
        day: dto.day,
        docks: dto.docks,
        resources: dto.resources,
        staff: dto.staff,
        operations: dto.operations,

        // Preserve change logs
        changeLogs: existingDTO.changeLogs || []
      };

      // Map merged DTO to domain
      const updatedDomain = OperationPlanMap.toDomainFromDTO(mergedDTO, id);
      if (updatedDomain === null) {
        return Result.fail<IOperationPlanDTO>('Invalid data provided for OperationPlan update');
      }

      // Conflict detection: check other plans on same day for resource/staff/time overlaps
      const conflicts = await this.detectConflicts(updatedDomain);
      if (conflicts.length > 0) {
        // Return warning-like failure with list of conflicts
        return Result.fail<IOperationPlanDTO>(`Conflicts detected: ${conflicts.join('; ')}`);
      }

      // Append change log with the user who made the update (not the original author)
      const now = new Date();
      const changeDate = { day: now.getDate(), month: now.getMonth() + 1, year: now.getFullYear() };
      const updateAuthorId = dto.author || 'unknown'; // The person making the update

      // Use domain method to add change log (create AuthorID and DateVO in domain)
      const authorResult = (await import('../domain/Shared/AuthorID.js')).AuthorID.create(updateAuthorId);
      const dateVOResult = (await import('../domain/Shared/Date.js')).DateVO.createFromParts(changeDate.day, changeDate.month, changeDate.year, true);

      if (authorResult.isFailure || dateVOResult.isFailure) {
        this.logger.warn('Failed to create change log VO/Author');
      } else {
        // append change log to domain object
        updatedDomain.addChangeLog(authorResult.getValue(), dateVOResult.getValue(), changeReason);
      }

      // Save updated plan (repo.save updates existing document preserving ID)
      const saved = await this.operationPlanRepo.save(updatedDomain);
      const dtoResult = OperationPlanMap.toDTO(saved);

      this.logger.silly('OperationPlan updated successfully: %s', id);
      return Result.ok<IOperationPlanDTO>(dtoResult);
    } catch (e) {
      this.logger.error('Error updating OperationPlan: %o', e);
      const errorMessage = e instanceof Error ? e.message : 'Error updating OperationPlan';
      return Result.fail<IOperationPlanDTO>(errorMessage);
    }
  }

  /**
   * Detects conflicts of resources or staff between the provided plan and other plans on the same day.
   * Returns an array of human-readable conflict descriptions.
   * Only compares against other plans that share the same groupId as the plan being checked
   * (plans with undefined groupId are considered in the same group only when the checked plan also has no groupId).
   */
  private async detectConflicts(planToCheck: import('../domain/OperationPlan/Entities/OperationPlan.js').OperationPlan): Promise<string[]> {
    const conflicts: string[] = [];
    // Find all plans for the same day
    const allPlans = await this.operationPlanRepo.findAll();
    // Restrict to plans for the same day AND that belong to the same groupId as planToCheck.
    // Treat undefined groupId as a valid value and only match when both are undefined.
    const groupIdToCheck = planToCheck.groupId ?? null;
    const sameDayPlans = allPlans.filter(p =>
      p.day.day === planToCheck.day.day &&
      p.day.month === planToCheck.day.month &&
      p.day.year === planToCheck.day.year &&
      p.id.toString() !== planToCheck.id.toString() &&
      ((p.groupId ?? null) === groupIdToCheck)
    );

    // For each operation in planToCheck, verify no overlapping operation uses same resource or staff in other plans
    for (const op of planToCheck.operations) {
      for (const otherPlan of sameDayPlans) {
        for (const otherOp of otherPlan.operations) {
          // same dock and overlapping time window
          if (otherOp.dockId === op.dockId) {
            const overlap = !(op.timeWindow.endHour <= otherOp.timeWindow.startHour || op.timeWindow.startHour >= otherOp.timeWindow.endHour);
            if (overlap) {
              if (otherOp.assignedResourceId === op.assignedResourceId) {
                conflicts.push(`Resource '${op.assignedResourceId}' double-booked between plan ${planToCheck.id.toString()} and ${otherPlan.id.toString()} for IMO ${op.imo}`);
              }
              if (otherOp.assignedStaffId === op.assignedStaffId) {
                conflicts.push(`Staff '${op.assignedStaffId}' double-booked between plan ${planToCheck.id.toString()} and ${otherPlan.id.toString()} for IMO ${op.imo}`);
              }
            }
          }
        }
      }
    }

    return conflicts;
  }

  /**
   * Creates multiple OperationPlans in a batch.
   * Maps DTOs to domain, calls repo.saveManyWithGroup, and returns created DTOs with groupId.
   */
  public async createOperationPlans(plans: IOperationPlanDTO[], groupId?: string): Promise<Result<IOperationPlanDTO[]>> {
    try {
      this.logger.silly('Creating multiple OperationPlans (batch)');

      const domainPlans: import('../domain/OperationPlan/Entities/OperationPlan.js').OperationPlan[] = [];
      for (const dto of plans) {
        const domain = OperationPlanMap.toDomainFromDTO(dto);
        if (domain === null) {
          return Result.fail<IOperationPlanDTO[]>('Failed to convert DTO to domain for one or more plans');
        }
        domainPlans.push(domain);
      }

      const saved = await this.operationPlanRepo.saveManyWithGroup(domainPlans, groupId);
      const dtos = saved.map(sp => OperationPlanMap.toDTO(sp));
      return Result.ok<IOperationPlanDTO[]>(dtos);
    } catch (e) {
      this.logger.error('Error creating operation plans batch: %o', e);
      const errorMessage = e instanceof Error ? e.message : 'Error creating operation plans';
      return Result.fail<IOperationPlanDTO[]>(errorMessage);
    }
  }
}
