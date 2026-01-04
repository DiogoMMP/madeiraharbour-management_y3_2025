import { IncidentTypeName } from "../../../../../domain/IncidentType/ValueObjects/IncidentTypeName.js";

describe("IncidentTypeName", () => {
  test("creates valid name", () => {
    const result = IncidentTypeName.create("Container damage");
    expect(result.isSuccess).toBe(true);
    expect(result.getValue().value).toBe("Container damage");
  });

  test("trims input", () => {
    const result = IncidentTypeName.create("  Container damage  ");
    expect(result.isSuccess).toBe(true);
    expect(result.getValue().value).toBe("Container damage");
  });

  test("accepts name at max length (100 chars)", () => {
    const longName = "A".repeat(100);
    const result = IncidentTypeName.create(longName);
    expect(result.isSuccess).toBe(true);
    expect(result.getValue().value).toBe(longName);
  });

  test("rejects name exceeding max length", () => {
    const tooLong = "A".repeat(101);
    const result = IncidentTypeName.create(tooLong);
    expect(result.isFailure).toBe(true);
    expect(result.error).toContain('100');
  });

  test("rejects empty string", () => {
    expect(IncidentTypeName.create("").isFailure).toBe(true);
    expect(IncidentTypeName.create("   ").isFailure).toBe(true);
  });

  test("rejects null/undefined", () => {
    expect(IncidentTypeName.create(null as any).isFailure).toBe(true);
    expect(IncidentTypeName.create(undefined as any).isFailure).toBe(true);
  });

  test("equality works correctly", () => {
    const name1 = IncidentTypeName.create("Container damage").getValue();
    const name2 = IncidentTypeName.create("Container damage").getValue();
    const name3 = IncidentTypeName.create("Structural damage").getValue();

    expect(name1.equals(name2)).toBe(true);
    expect(name1.equals(name3)).toBe(false);
  });
});

