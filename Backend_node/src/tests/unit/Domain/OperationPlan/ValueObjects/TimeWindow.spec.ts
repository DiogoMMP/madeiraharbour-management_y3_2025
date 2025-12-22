import { TimeWindow } from '../../../../../domain/OperationPlan/ValueObjects/TimeWindow.js';

describe('TimeWindow', () => {
  it('create valid range (hours 1..24)', () => {
    const result = TimeWindow.create(8, 12);
    expect(result.isSuccess).toBe(true);
    expect(result.getValue().startHour).toBe(8);
    expect(result.getValue().endHour).toBe(12);
  });

  it('allow zero-length window when start == end', () => {
    const result = TimeWindow.create(10, 10);
    expect(result.isSuccess).toBe(true);
  });

  it('accept boundary hours 1 and 24', () => {
    const result1 = TimeWindow.create(1, 24);
    expect(result1.isSuccess).toBe(true);
    expect(result1.getValue().startHour).toBe(1);
    expect(result1.getValue().endHour).toBe(24);
  });

  it('reject out of bounds (hour 0 or hour > 24)', () => {
    expect(TimeWindow.create(0, 12).isFailure).toBe(true);
    expect(TimeWindow.create(25, 12).isFailure).toBe(true);
    expect(TimeWindow.create(8, 0).isFailure).toBe(true);
    expect(TimeWindow.create(8, 25).isFailure).toBe(true);
  });

  it('reject start > end', () => {
    const result = TimeWindow.create(14, 8);
    expect(result.isFailure).toBe(true);
    expect(result.error).toContain('before or equal');
  });

  it('reject non-integer hours', () => {
    expect(TimeWindow.create(8.5, 12).isFailure).toBe(true);
    expect(TimeWindow.create(8, 12.5).isFailure).toBe(true);
  });

  it('reject null/undefined hours', () => {
    expect(TimeWindow.create(null as any, 12).isFailure).toBe(true);
    expect(TimeWindow.create(8, null as any).isFailure).toBe(true);
    expect(TimeWindow.create(undefined as any, 12).isFailure).toBe(true);
    expect(TimeWindow.create(8, undefined as any).isFailure).toBe(true);
  });

  it('overlap detection', () => {
    const tw1 = TimeWindow.create(8, 12).getValue();
    const tw2 = TimeWindow.create(10, 14).getValue();
    expect(tw1.overlaps(tw2)).toBe(true);
  });

  it('no overlap for adjacent windows', () => {
    const tw1 = TimeWindow.create(8, 12).getValue();
    const tw2 = TimeWindow.create(12, 16).getValue();
    expect(tw1.overlaps(tw2)).toBe(false);
  });

  it('no overlap for separate windows', () => {
    const tw1 = TimeWindow.create(8, 10).getValue();
    const tw2 = TimeWindow.create(14, 18).getValue();
    expect(tw1.overlaps(tw2)).toBe(false);
  });

  it('duration in hours', () => {
    const tw = TimeWindow.create(8, 14).getValue();
    expect(tw.durationHours).toBe(6);
  });

  it('toString returns correct format', () => {
    const tw = TimeWindow.create(8, 14).getValue();
    expect(tw.toString()).toBe('8-14');
  });
});

