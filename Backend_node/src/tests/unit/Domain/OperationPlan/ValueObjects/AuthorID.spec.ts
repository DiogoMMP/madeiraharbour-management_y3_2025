import { AuthorID } from "../../../../../domain/Shared/AuthorID.js";

describe("AuthorID", () => {
  test("creates with valid string", () => {
    const res = AuthorID.create("operator-123");
    expect(res.isSuccess).toBe(true);
    expect(res.getValue().value).toBe("operator-123");
  });

  test("trims whitespace", () => {
    const res = AuthorID.create("  operator-123  ");
    expect(res.isSuccess).toBe(true);
    expect(res.getValue().value).toBe("operator-123");
  });

  test("rejects empty string", () => {
    expect(AuthorID.create("").isFailure).toBe(true);
    expect(AuthorID.create("   ").isFailure).toBe(true);
  });

  test("rejects null/undefined", () => {
    expect(AuthorID.create(null as any).isFailure).toBe(true);
    expect(AuthorID.create(undefined as any).isFailure).toBe(true);
  });
});

