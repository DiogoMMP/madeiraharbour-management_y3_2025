import { ParentIncidentType } from "../../../../../domain/IncidentType/ValueObjects/ParentIncidentType.js";
import { IncidentTypeID } from "../../../../../domain/IncidentType/ValueObjects/IncidentTypeID.js";

describe("ParentIncidentType", () => {
  let validParentId: IncidentTypeID;

  beforeEach(() => {
    validParentId = IncidentTypeID.create("T-INC001").getValue();
  });

  test("creates valid parent with level", () => {
    const parent = ParentIncidentType.create(validParentId, 1);
    expect(parent).toBeDefined();
    expect(parent.parentIncidentTypeId).toBe(validParentId);
    expect(parent.level).toBe(1);
  });

  test("accepts different levels", () => {
    const parent1 = ParentIncidentType.create(validParentId, 1);
    const parent2 = ParentIncidentType.create(validParentId, 5);
    const parent3 = ParentIncidentType.create(validParentId, 10);

    expect(parent1.level).toBe(1);
    expect(parent2.level).toBe(5);
    expect(parent3.level).toBe(10);
  });

  test("exposes parentIncidentTypeId correctly", () => {
    const parent = ParentIncidentType.create(validParentId, 2);
    expect(parent.parentIncidentTypeId.id.toString()).toBe("T-INC001");
  });

  test("equality works correctly", () => {
    const id1 = IncidentTypeID.create("T-INC001").getValue();
    const id2 = IncidentTypeID.create("T-INC002").getValue();

    const parent1 = ParentIncidentType.create(id1, 1);
    const parent2 = ParentIncidentType.create(id1, 1);
    const parent3 = ParentIncidentType.create(id2, 1);
    const parent4 = ParentIncidentType.create(id1, 2);

    expect(parent1.equals(parent2)).toBe(true);
    expect(parent1.equals(parent3)).toBe(false); // different ID
    expect(parent1.equals(parent4)).toBe(false); // different level
  });

  test("allows level 0 (special case for root parent)", () => {
    const parent = ParentIncidentType.create(validParentId, 0);
    expect(parent.level).toBe(0);
  });

  test("handles large level numbers", () => {
    const parent = ParentIncidentType.create(validParentId, 999);
    expect(parent.level).toBe(999);
  });
});

