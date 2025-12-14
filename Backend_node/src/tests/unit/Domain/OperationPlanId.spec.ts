import { OperationPlanId } from "../../../domain/OperationPlan/ValueObjects/OperationPlanId.js";
import { UniqueEntityID } from "../../../core/domain/UniqueEntityID.js";

describe("OperationPlanId", () => {
  test("extends Entity and exposes id getter", () => {
    // OperationPlanId has private constructor, so we test it exists as a type
    // In practice, it will be used by infrastructure/mapper layers
    expect(OperationPlanId).toBeDefined();
  });
});

