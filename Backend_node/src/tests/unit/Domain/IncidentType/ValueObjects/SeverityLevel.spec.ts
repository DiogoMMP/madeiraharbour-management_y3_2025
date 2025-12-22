import { SeverityLevel } from "../../../../../domain/IncidentType/ValueObjects/SeverityLevel.js";

describe("SeverityLevel", () => {
  test("creates valid severity levels", () => {
    expect(SeverityLevel.create("Minor").isSuccess).toBe(true);
    expect(SeverityLevel.create("Major").isSuccess).toBe(true);
    expect(SeverityLevel.create("Critical").isSuccess).toBe(true);
  });

  test("exposes value correctly", () => {
    const severity = SeverityLevel.create("Major").getValue();
    expect(severity.value).toBe("Major");
  });

  test("rejects invalid severity levels", () => {
    expect(SeverityLevel.create("Low").isFailure).toBe(true);
    expect(SeverityLevel.create("High").isFailure).toBe(true);
    expect(SeverityLevel.create("MINOR").isFailure).toBe(true); // case sensitive
  });

  test("trims input", () => {
    const result = SeverityLevel.create("  Critical  ");
    expect(result.isSuccess).toBe(true);
    expect(result.getValue().value).toBe("Critical");
  });

  test("rejects empty string", () => {
    expect(SeverityLevel.create("").isFailure).toBe(true);
    expect(SeverityLevel.create("   ").isFailure).toBe(true);
  });

  test("rejects null/undefined", () => {
    expect(SeverityLevel.create(null as any).isFailure).toBe(true);
    expect(SeverityLevel.create(undefined as any).isFailure).toBe(true);
  });

  test("equality works correctly", () => {
    const sev1 = SeverityLevel.create("Minor").getValue();
    const sev2 = SeverityLevel.create("Minor").getValue();
    const sev3 = SeverityLevel.create("Critical").getValue();

    expect(sev1.equals(sev2)).toBe(true);
    expect(sev1.equals(sev3)).toBe(false);
  });
});

