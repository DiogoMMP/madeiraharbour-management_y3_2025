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
}
