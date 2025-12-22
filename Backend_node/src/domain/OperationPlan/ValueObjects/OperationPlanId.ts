import { Entity } from "../../../core/domain/Entity.js";
import { UniqueEntityID } from "../../../core/domain/UniqueEntityID.js";

/**
 * Domain-level typed identifier for OperationPlan.
 */
export class OperationPlanId extends Entity<any> {
  get id(): UniqueEntityID {
    return this._id;
  }

  private constructor(id?: UniqueEntityID) {
    super(null, id);
  }
}

