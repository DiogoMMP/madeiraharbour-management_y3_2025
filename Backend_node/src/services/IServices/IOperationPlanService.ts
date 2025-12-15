import { Result } from "../../core/logic/Result.js";
import type IOperationPlanDTO from "../../dto/IOperationPlanDTO.js";

/**
 * Service interface for OperationPlan operations - US 4.1.2
 */
export default interface IOperationPlanService {
  /**
   * Creates and saves an OperationPlan (US 4.1.2).
   * The plan is already generated, this just stores it in the OEM module.
   * @param operationPlanDTO - The OperationPlan data transfer object.
   * @returns Result containing the created OperationPlan DTO or error.
   */
  createOperationPlan(operationPlanDTO: IOperationPlanDTO): Promise<Result<IOperationPlanDTO>>;
}
