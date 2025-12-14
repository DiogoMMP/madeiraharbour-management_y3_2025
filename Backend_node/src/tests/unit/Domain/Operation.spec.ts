import { AssignedResource } from "../../../domain/OperationPlan/ValueObjects/AssignedResource.js";
import { TimeWindow } from "../../../domain/OperationPlan/ValueObjects/TimeWindow.js";
import { Operation } from "../../../domain/OperationPlan/ValueObjects/Operation.js";

describe("Operation", () => {
  const resource = AssignedResource.create({ resourceId: "crane-01", type: "PhysicalResource", quantity: 1 }).getValue();
  const tw = TimeWindow.parse("08", "10").getValue();

  test("create valid operation (hour windows)", () => {
    const res = Operation.create({ imo: "1234567", timeWindow: tw, assignedResource: resource });
    expect(res.isSuccess).toBe(true);
    const op = res.getValue();
    expect(op.imo).toBe("1234567");
    expect(op.timeWindow.toString()).toBe("08-10");
    expect(op.assignedResource.resourceId).toBe("crane-01");
  });

  test("invalid IMO rejected (non-numeric)", () => {
    const res = Operation.create({ imo: "ABC", timeWindow: tw, assignedResource: resource });
    expect(res.isFailure).toBe(true);
  });

  test("invalid IMO rejected (wrong length)", () => {
    expect(Operation.create({ imo: "123", timeWindow: tw, assignedResource: resource }).isFailure).toBe(true);
    expect(Operation.create({ imo: "12345678", timeWindow: tw, assignedResource: resource }).isFailure).toBe(true);
  });

  test("empty IMO rejected", () => {
    expect(Operation.create({ imo: "", timeWindow: tw, assignedResource: resource }).isFailure).toBe(true);
    expect(Operation.create({ imo: "   ", timeWindow: tw, assignedResource: resource }).isFailure).toBe(true);
  });

  test("null/undefined props rejected", () => {
    expect(Operation.create({ imo: null as any, timeWindow: tw, assignedResource: resource }).isFailure).toBe(true);
    expect(Operation.create({ imo: "1234567", timeWindow: null as any, assignedResource: resource }).isFailure).toBe(true);
    expect(Operation.create({ imo: "1234567", timeWindow: tw, assignedResource: null as any }).isFailure).toBe(true);
  });

  test("overlap uses time window (hours)", () => {
    const a = Operation.create({ imo: "1234567", timeWindow: TimeWindow.parse("08", "10").getValue(), assignedResource: resource }).getValue();
    const b = Operation.create({ imo: "1234567", timeWindow: TimeWindow.parse("09", "11").getValue(), assignedResource: resource }).getValue();
    const c = Operation.create({ imo: "1234567", timeWindow: TimeWindow.parse("10", "11").getValue(), assignedResource: resource }).getValue();
    expect(a.overlaps(b)).toBe(true);
    expect(a.overlaps(c)).toBe(false);
  });

  test("operations with different vessels can overlap", () => {
    const op1 = Operation.create({ imo: "1111111", timeWindow: TimeWindow.parse("08", "10").getValue(), assignedResource: resource }).getValue();
    const op2 = Operation.create({ imo: "2222222", timeWindow: TimeWindow.parse("09", "11").getValue(), assignedResource: resource }).getValue();
    expect(op1.overlaps(op2)).toBe(true);
  });
});
