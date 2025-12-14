import { AssignedResource } from "../../../domain/OperationPlan/ValueObjects/AssignedResource.js";

describe("AssignedResource", () => {
  test("creates with positive quantity (PhysicalResource)", () => {
    const res = AssignedResource.create({ resourceId: "crane-01", type: "PhysicalResource", quantity: 2 });
    expect(res.isSuccess).toBe(true);
    const ar = res.getValue();
    expect(ar.resourceId).toBe("crane-01");
    expect(ar.type).toBe("PhysicalResource");
    expect(ar.quantity).toBe(2);
  });

  test("creates with positive quantity (Staff)", () => {
    const res = AssignedResource.create({ resourceId: "team-A", type: "Staff", quantity: 5 });
    expect(res.isSuccess).toBe(true);
    const ar = res.getValue();
    expect(ar.resourceId).toBe("team-A");
    expect(ar.type).toBe("Staff");
    expect(ar.quantity).toBe(5);
  });

  test("rejects zero quantity", () => {
    expect(AssignedResource.create({ resourceId: "team-A", type: "Staff", quantity: 0 }).isFailure).toBe(true);
  });

  test("rejects negative quantity", () => {
    expect(AssignedResource.create({ resourceId: "crane-02", type: "PhysicalResource", quantity: -1 }).isFailure).toBe(true);
  });

  test("rejects null/undefined props", () => {
    expect(AssignedResource.create({ resourceId: null as any, type: "Staff", quantity: 1 }).isFailure).toBe(true);
    expect(AssignedResource.create({ resourceId: "team-A", type: null as any, quantity: 1 }).isFailure).toBe(true);
    expect(AssignedResource.create({ resourceId: "team-A", type: "Staff", quantity: null as any }).isFailure).toBe(true);
  });
});

