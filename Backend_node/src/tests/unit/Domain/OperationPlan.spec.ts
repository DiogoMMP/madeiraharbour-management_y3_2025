import { OperationPlan } from "../../../domain/OperationPlan/Entities/OperationPlan.js";
import { DateVO } from "../../../domain/Shared/Date.js";
import { AuthorID } from "../../../domain/Shared/AuthorID.js";
import { Algorithm } from "../../../domain/OperationPlan/ValueObjects/Algorithm.js";
import { Operation } from "../../../domain/OperationPlan/ValueObjects/Operation.js";
import { TimeWindow } from "../../../domain/OperationPlan/ValueObjects/TimeWindow.js";
import { AssignedResource } from "../../../domain/OperationPlan/ValueObjects/AssignedResource.js";
import { UniqueEntityID } from "../../../core/domain/UniqueEntityID.js";

describe("OperationPlan", () => {
  const author = AuthorID.create("operator-123").getValue();
  const algorithm = Algorithm.create("Heuristic").getValue();
  const today = new Date();
  const day = DateVO.createFromParts(today.getDate(), today.getMonth() + 1, today.getFullYear()).getValue();
  const resource = AssignedResource.create({ resourceId: "crane-01", type: "PhysicalResource", quantity: 1 }).getValue();

  const op1 = Operation.create({ imo: "1234567", timeWindow: TimeWindow.parse("08", "10").getValue(), assignedResource: resource }).getValue();
  const op2 = Operation.create({ imo: "7654321", timeWindow: TimeWindow.parse("09", "11").getValue(), assignedResource: resource }).getValue();

  test("create plan with overlapping operations (hours)", () => {
    const createdAt = day;
    const res = OperationPlan.create({ day, author, algorithm, operations: [op1, op2], createdAt });
    expect(res.isSuccess).toBe(true);
    const plan = res.getValue();
    expect(plan.operations.length).toBe(2);
    expect(plan.operationsForImo("1234567").length).toBe(1);
  });

  test("exposes id from AggregateRoot", () => {
    const specificId = new UniqueEntityID("my-uuid-123");
    const plan = OperationPlan.create({ day, author, algorithm, operations: [], createdAt: day }, specificId).getValue();
    expect(plan.id).toBeDefined();
    expect(plan.id.toString()).toBe("my-uuid-123");
  });

  test("add operation (hours)", () => {
    const plan = OperationPlan.create({ day, author, algorithm, operations: [], createdAt: day }).getValue();
    const op3 = Operation.create({ imo: "1234567", timeWindow: TimeWindow.parse("10", "12").getValue(), assignedResource: resource }).getValue();
    plan.addOperation(op3);
    expect(plan.operations.length).toBe(1);
    expect(plan.operationsForImo("1234567").length).toBe(1);
  });

  test("rejects non-array operations", () => {
    const res = OperationPlan.create({ day, author, algorithm, operations: "not-an-array" as any, createdAt: day });
    expect(res.isFailure).toBe(true);
  });

  test("rejects null/undefined required props", () => {
    const res = OperationPlan.create({ day: null as any, author, algorithm, operations: [], createdAt: day });
    expect(res.isFailure).toBe(true);
  });
});
