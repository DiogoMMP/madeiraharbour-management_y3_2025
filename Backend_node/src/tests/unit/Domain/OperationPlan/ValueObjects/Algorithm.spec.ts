import { Algorithm } from "../../../../../domain/OperationPlan/ValueObjects/Algorithm.js";

describe("Algorithm", () => {
  test("supports all known algorithms", () => {
    expect(Algorithm.create("Bruteforce").isSuccess).toBe(true);
    expect(Algorithm.create("Heuristic").isSuccess).toBe(true);
    expect(Algorithm.create("Genetic").isSuccess).toBe(true);
  });

  test("exposes value correctly", () => {
    const algo = Algorithm.create("Heuristic").getValue();
    expect(algo.value).toBe("Heuristic");
  });

  test("rejects unknown algorithms", () => {
    expect(Algorithm.create("Random").isFailure).toBe(true);
    expect(Algorithm.create("Unknown").isFailure).toBe(true);
    expect(Algorithm.create("BRUTEFORCE").isFailure).toBe(true); // case sensitive
  });

  test("trims input", () => {
    const res = Algorithm.create("  Heuristic  ");
    expect(res.isSuccess).toBe(true);
    expect(res.getValue().value).toBe("Heuristic");
  });

  test("rejects empty string", () => {
    expect(Algorithm.create("").isFailure).toBe(true);
    expect(Algorithm.create("   ").isFailure).toBe(true);
  });

  test("rejects null/undefined", () => {
    expect(Algorithm.create(null as any).isFailure).toBe(true);
    expect(Algorithm.create(undefined as any).isFailure).toBe(true);
  });

  test("isSupported static method works", () => {
    expect(Algorithm.isSupported("Bruteforce")).toBe(true);
    expect(Algorithm.isSupported("Heuristic")).toBe(true);
    expect(Algorithm.isSupported("Genetic")).toBe(true);
    expect(Algorithm.isSupported("Random")).toBe(false);
  });
});
