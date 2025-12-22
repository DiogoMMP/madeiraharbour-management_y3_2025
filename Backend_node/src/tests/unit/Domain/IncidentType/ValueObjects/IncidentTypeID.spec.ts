import { IncidentTypeID } from "../../../../../domain/IncidentType/ValueObjects/IncidentTypeID.js";

describe("IncidentTypeID", () => {
  test("creates valid ID in format T-INC###", () => {
    expect(IncidentTypeID.create("T-INC001").isSuccess).toBe(true);
    expect(IncidentTypeID.create("T-INC123").isSuccess).toBe(true);
    expect(IncidentTypeID.create("T-INC999").isSuccess).toBe(true);
  });

  test("exposes value correctly", () => {
    const id = IncidentTypeID.create("T-INC042").getValue();
    expect(id.id.toString()).toBe("T-INC042");
  });

  test("rejects invalid format", () => {
    expect(IncidentTypeID.create("INC001").isFailure).toBe(true);
    expect(IncidentTypeID.create("T-INC01").isFailure).toBe(true); // wrong length
    expect(IncidentTypeID.create("T-INC1234").isFailure).toBe(true); // too long
    expect(IncidentTypeID.create("T-INC-001").isFailure).toBe(true);
    expect(IncidentTypeID.create("TINC001").isFailure).toBe(true);
  });

  test("rejects non-numeric sequence", () => {
    expect(IncidentTypeID.create("T-INCABC").isFailure).toBe(true);
    expect(IncidentTypeID.create("T-INC00A").isFailure).toBe(true);
  });

  test("rejects empty string", () => {
    expect(IncidentTypeID.create("").isFailure).toBe(true);
    expect(IncidentTypeID.create("   ").isFailure).toBe(true);
  });

  test("rejects null/undefined", () => {
    expect(IncidentTypeID.create(null as any).isFailure).toBe(true);
    expect(IncidentTypeID.create(undefined as any).isFailure).toBe(true);
  });

  test("equality works correctly", () => {
    const id1 = IncidentTypeID.create("T-INC001").getValue();
    const id2 = IncidentTypeID.create("T-INC001").getValue();
    const id3 = IncidentTypeID.create("T-INC002").getValue();

    expect(id1.equals(id2)).toBe(true);
    expect(id1.equals(id3)).toBe(false);
  });
});

