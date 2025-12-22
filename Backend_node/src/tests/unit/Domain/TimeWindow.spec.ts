import { TimeWindow } from "../../../domain/OperationPlan/ValueObjects/TimeWindow.js";

describe("TimeWindow", () => {
  test("create valid range (hours 1..24)", () => {
    const res = TimeWindow.create(8, 10);
    expect(res.isSuccess).toBe(true);
    expect(res.getValue().toString()).toBe("08-10");
  });

  test("allow zero-length window when start == end", () => {
    const res = TimeWindow.create(10, 10);
    expect(res.isSuccess).toBe(true);
    expect(res.getValue().toString()).toBe("10-10");
  });

  test("accept boundary hours 1 and 24", () => {
    expect(TimeWindow.create(1, 24).isSuccess).toBe(true);
    expect(TimeWindow.create(1, 1).isSuccess).toBe(true);
    expect(TimeWindow.create(24, 24).isSuccess).toBe(true);
  });

  test("reject out of bounds (start 0, end 25)", () => {
    expect(TimeWindow.create(0, 2).isFailure).toBe(true);
    expect(TimeWindow.create(23, 25).isFailure).toBe(true);
    expect(TimeWindow.create(0, 0).isFailure).toBe(true);
    expect(TimeWindow.create(25, 25).isFailure).toBe(true);
  });

  test("reject start > end", () => {
    expect(TimeWindow.create(15, 10).isFailure).toBe(true);
  });

  test("reject non-integer hours", () => {
    expect(TimeWindow.create(8.5, 10).isFailure).toBe(true);
    expect(TimeWindow.create(8, 10.5).isFailure).toBe(true);
  });

  test("reject null/undefined hours", () => {
    expect(TimeWindow.create(null as any, 10).isFailure).toBe(true);
    expect(TimeWindow.create(8, undefined as any).isFailure).toBe(true);
  });

  test("parse valid hours (strings)", () => {
    const res = TimeWindow.parse("09", "11");
    expect(res.isSuccess).toBe(true);
    const tw = res.getValue();
    expect(tw.startHour).toBe(9);
    expect(tw.endHour).toBe(11);
  });

  test("parse single digit hours", () => {
    const res = TimeWindow.parse("9", "11");
    expect(res.isSuccess).toBe(true);
    expect(res.getValue().startHour).toBe(9);
  });

  test("reject invalid string formats", () => {
    expect(TimeWindow.parse("abc", "10").isFailure).toBe(true);
    expect(TimeWindow.parse("8", "xyz").isFailure).toBe(true);
    expect(TimeWindow.parse("", "10").isFailure).toBe(true);
  });

  test("overlap detection with hour semantics and zero-length handling", () => {
    const a = TimeWindow.parse("08", "10").getValue();
    const b = TimeWindow.parse("09", "11").getValue();
    const c = TimeWindow.parse("10", "10").getValue(); // zero-length
    const d = TimeWindow.parse("10", "12").getValue();
    expect(a.overlaps(b)).toBe(true);
    expect(a.overlaps(d)).toBe(false);
    expect(a.overlaps(c)).toBe(false); // zero-length should not overlap
    expect(c.overlaps(d)).toBe(false);
  });

  test("no overlap for adjacent windows", () => {
    const a = TimeWindow.create(8, 10).getValue();
    const b = TimeWindow.create(10, 12).getValue();
    expect(a.overlaps(b)).toBe(false);
    expect(b.overlaps(a)).toBe(false);
  });
});
