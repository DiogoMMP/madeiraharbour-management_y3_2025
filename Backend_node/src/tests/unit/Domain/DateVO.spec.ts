import { DateVO } from "../../../domain/Shared/Date.js";

describe("DateVO", () => {
  test("parses valid future date", () => {
    const today = new Date();
    const future = new Date(today.getFullYear(), today.getMonth(), today.getDate() + 1);
    const s = `${String(future.getDate()).padStart(2, '0')}-${String(future.getMonth() + 1).padStart(2, '0')}-${future.getFullYear()}`;
    const res = DateVO.parse(s);
    expect(res.isSuccess).toBe(true);
    const vo = res.getValue();
    expect(vo.toString()).toBe(s);
  });

  test("accepts today's date", () => {
    const today = new Date();
    const s = `${String(today.getDate()).padStart(2, '0')}-${String(today.getMonth() + 1).padStart(2, '0')}-${today.getFullYear()}`;
    const res = DateVO.parse(s);
    expect(res.isSuccess).toBe(true);
  });

  test("rejects past date", () => {
    const today = new Date();
    const past = new Date(today.getFullYear(), today.getMonth(), today.getDate() - 1);
    const s = `${String(past.getDate()).padStart(2, '0')}-${String(past.getMonth() + 1).padStart(2, '0')}-${past.getFullYear()}`;
    expect(DateVO.parse(s).isFailure).toBe(true);
  });

  test("createFromParts valid and isBefore check", () => {
    const today = new Date();
    const d1 = DateVO.createFromParts(today.getDate(), today.getMonth() + 1, today.getFullYear()).getValue();
    const future = new Date(today);
    future.setDate(today.getDate() + 5);
    const d2 = DateVO.createFromParts(future.getDate(), future.getMonth() + 1, future.getFullYear()).getValue();
    expect(d1.isBefore(d2)).toBe(true);
    expect(d2.isBefore(d1)).toBe(false);
  });

  test("exposes day, month, year getters", () => {
    const today = new Date();
    const vo = DateVO.createFromParts(today.getDate(), today.getMonth() + 1, today.getFullYear()).getValue();
    expect(vo.day).toBe(today.getDate());
    expect(vo.month).toBe(today.getMonth() + 1);
    expect(vo.year).toBe(today.getFullYear());
  });

  test("rejects invalid month", () => {
    const today = new Date();
    expect(DateVO.createFromParts(15, 0, today.getFullYear()).isFailure).toBe(true);
    expect(DateVO.createFromParts(15, 13, today.getFullYear()).isFailure).toBe(true);
  });

  test("rejects invalid day for month", () => {
    const today = new Date();
    expect(DateVO.createFromParts(32, 1, today.getFullYear()).isFailure).toBe(true);
    expect(DateVO.createFromParts(30, 2, today.getFullYear()).isFailure).toBe(true); // Feb 30
  });

  test("rejects malformed string", () => {
    expect(DateVO.parse("invalid").isFailure).toBe(true);
    expect(DateVO.parse("12/12/2025").isFailure).toBe(true);
    expect(DateVO.parse("12-13-2025").isFailure).toBe(true); // invalid month
  });

  test("tryParse returns null for invalid", () => {
    expect(DateVO.tryParse("")).toBeNull();
    expect(DateVO.tryParse("abc-def-ghij")).toBeNull();
  });

  test("rejects null/undefined", () => {
    expect(DateVO.createFromParts(null as any, 1, 2025).isFailure).toBe(true);
    expect(DateVO.createFromParts(15, undefined as any, 2025).isFailure).toBe(true);
  });
});

