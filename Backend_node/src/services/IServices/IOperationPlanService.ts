import { Result } from "../../core/logic/Result.js";
import type IOperationPlanDTO from "../../dto/IOperationPlanDTO.js";
import type { ICargoManifestDTO } from "../../dto/IOperationPlanDTO.js";

/**
 * Service interface for OperationPlan operations - US 4.1.2
 */
export default interface IOperationPlanService {
  /**
   * Creates and saves an OperationPlan (US 4.1.2).
   * The plan is already generated, this just stores it in the OEM module.
   * The ID is auto-generated incrementally (OP-1, OP-2, etc.).
   * @param operationPlanDTO - The OperationPlan data transfer object.
   * @returns Result containing the created OperationPlan DTO with the assigned ID.
   */
  createOperationPlan(operationPlanDTO: IOperationPlanDTO): Promise<Result<IOperationPlanDTO>>;

  /**
   * Generates an OperationPlan from cargo manifest data.
   * Creates operations in order: Preparing -> Unloading -> Loading
   * Returns the generated DTO (does NOT save to database).
   * @param cargoManifestDTO - The cargo manifest data.
   * @returns Result containing the generated OperationPlan DTO.
   */
  generateFromCargoManifest(cargoManifestDTO: ICargoManifestDTO): Result<IOperationPlanDTO>;

  /**
   * Gets an OperationPlan by ID.
   * @param id - The OperationPlan ID (e.g., "OP-1").
   * @returns Result containing the OperationPlan DTO or error.
   */
  getOperationPlanById(id: string): Promise<Result<IOperationPlanDTO>>;

  /**
   * Gets all OperationPlans.
   * @returns Result containing array of all OperationPlan DTOs.
   */
  getAllOperationPlans(): Promise<Result<IOperationPlanDTO[]>>;

  /**
   * Gets OperationPlans within a specific date range.
   * @param startDate - The start date of the range.
   * @param endDate - The end date of the range.
   * @returns Result containing array of OperationPlan DTOs within the date range.
   */
  getOperationPlansByDateRange(
    startDate: Date,
    endDate?: Date
  ): Promise<Result<IOperationPlanDTO[]>>;

  /**
   * Gets OperationPlans for a specific VVN (IMO number).
   * @param vvnImo - The VVN's IMO number.
   */
  getOperationPlansByVvnImo(vvnImo: string): Promise<Result<IOperationPlanDTO[]>>;

  /**
   * Gets OperationPlans within a date range for a specific VVN (IMO number).
   * @param startDate - The start date of the range.
   * @param endDate - The end date of the range.
   * @param vvnImo - The VVN's IMO number.
   * @returns Result containing array of OperationPlan DTOs for that VVN within the date range.
   */
  getOperationPlansByDateAndVvnImo(
      vvnImo: string,
      startDate: Date,
      endDate?: Date
  ): Promise<Result<IOperationPlanDTO[]>>;
  
  /**
   * Updates an existing OperationPlan by ID using the provided DTO and change reason.
   * Returns the updated OperationPlan DTO on success.
   */
  updateOperationPlan(id: string, dto: IOperationPlanDTO, changeReason: string): Promise<Result<IOperationPlanDTO>>;

  /**
   * Creates multiple OperationPlans in a single batch and assigns them a shared groupId.
   * If groupId is not provided the service will request the repository to compute the next groupId.
   */
  createOperationPlans(plans: IOperationPlanDTO[], groupId?: string): Promise<Result<IOperationPlanDTO[]>>;

  /**
   * Regenerates all Operation Plans for a specific day (US 4.1.5).
   * WARNING: This will DELETE all existing plans for that day and create new ones.
   * @param day - The target day for plan regeneration.
   * @param author - The user requesting the regeneration.
   * @param algorithm - The algorithm to use for plan generation.
   * @param cargoManifests - Array of cargo manifests for VVNs on that day.
   * @returns Result containing the regenerated OperationPlan DTOs.
   */
  regeneratePlansForDay(
    day: { day: number; month: number; year: number },
    author: string,
    algorithm: string,
    cargoManifests: ICargoManifestDTO[]
  ): Promise<Result<IOperationPlanDTO[]>>;
}
