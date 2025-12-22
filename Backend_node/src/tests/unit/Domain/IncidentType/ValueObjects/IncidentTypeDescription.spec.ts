import { IncidentTypeDescription } from "../../../../../domain/IncidentType/ValueObjects/IncidentTypeDescription.js";

describe("IncidentTypeDescription", () => {
  test("creates valid description", () => {
    const desc = IncidentTypeDescription.create("Minor damage to container side");
    expect(desc).toBeDefined();
    expect(desc.value).toBe("Minor damage to container side");
  });

  test("trims input", () => {
    const desc = IncidentTypeDescription.create("  Some description  ");
    expect(desc.value).toBe("Some description");
  });

  test("accepts description at max length (1000 chars)", () => {
    const longDesc = "A".repeat(1000);
    const desc = IncidentTypeDescription.create(longDesc);
    expect(desc).toBeDefined();
    expect(desc.value).toBe(longDesc);
  });

  test("truncates description exceeding max length (1000 chars)", () => {
    const tooLong = "A".repeat(1001);
    const desc = IncidentTypeDescription.create(tooLong);
    expect(desc).toBeDefined();
    expect(desc.value.length).toBe(1000);
    expect(desc.value).toBe("A".repeat(1000));
  });

  test("handles empty string as empty description", () => {
    const desc = IncidentTypeDescription.create("");
    expect(desc).toBeDefined();
    expect(desc.value).toBe("");
  });

  test("handles null/undefined as empty description", () => {
    const desc1 = IncidentTypeDescription.create(null as any);
    expect(desc1.value).toBe("");

    const desc2 = IncidentTypeDescription.create(undefined as any);
    expect(desc2.value).toBe("");
  });


  test("equality works correctly", () => {
    const desc1 = IncidentTypeDescription.create("Same description");
    const desc2 = IncidentTypeDescription.create("Same description");
    const desc3 = IncidentTypeDescription.create("Different description");

    expect(desc1.equals(desc2)).toBe(true);
    expect(desc1.equals(desc3)).toBe(false);
  });
});

