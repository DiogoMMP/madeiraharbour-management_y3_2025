import { describe, it, expect } from '@jest/globals';
import {DateTimeWindow} from '../../../../../domain/VesselVisitExecution/ValueObjects/DateTimeWindow';

// helper to produce future dates for tests (days,hours,minutes ahead of now)
const futureDate = (days = 1, hours = 0, minutes = 0) => {
  const now = Date.now();
  const ms = ((days * 24 + hours) * 60 + minutes) * 60000;
  return new Date(now + ms);
};

describe('DateTimeWindow Value Object', () => {
  it('creates successfully from ISO strings and normalizes to ISO', () => {
    const start = futureDate(1, 10, 0).toISOString();
    const end = futureDate(1, 11, 15).toISOString();

    const res = DateTimeWindow.create(start, end);
    expect(res.isSuccess).toBe(true);
    const dtw = res.getValue();
    expect(dtw.startISO).toBe(new Date(start).toISOString());
    expect(dtw.endISO).toBe(new Date(end).toISOString());
    expect(dtw.durationMinutes).toBe(75);
    expect(dtw.toString()).toBe(`${dtw.startISO}/${dtw.endISO}`);
  });

  it('fails when startISO or endISO missing or invalid', () => {
    expect(DateTimeWindow.create('', futureDate(1, 11, 0).toISOString()).isFailure).toBe(true);
    expect(DateTimeWindow.create('invalid', futureDate(1, 11, 0).toISOString()).isFailure).toBe(true);
    expect(DateTimeWindow.create(futureDate(1, 11, 0).toISOString(), futureDate(1, 10, 0).toISOString()).isFailure).toBe(true);
  });

  it('createFromDate accepts Date objects and strings', () => {
    const s = futureDate(1, 9, 30);
    const e = futureDate(1, 10, 0);
    const res = DateTimeWindow.createFromDate(s, e);
    expect(res.isSuccess).toBe(true);
    const dt = res.getValue();
    expect(dt.durationMinutes).toBe(30);

    // also accept string inputs
    const res2 = DateTimeWindow.createFromDate(futureDate(1, 12, 0).toISOString(), futureDate(1, 12, 45).toISOString());
    expect(res2.isSuccess).toBe(true);
    expect(res2.getValue().durationMinutes).toBe(45);
  });

  it('overlaps detection works and minute precision is respected', () => {
    const a = DateTimeWindow.create(futureDate(1, 8, 0).toISOString(), futureDate(1, 9, 0).toISOString()).getValue();
    const b = DateTimeWindow.create(futureDate(1, 8, 30).toISOString(), futureDate(1, 9, 30).toISOString()).getValue();
    const c = DateTimeWindow.create(futureDate(1, 9, 0).toISOString(), futureDate(1, 10, 0).toISOString()).getValue(); // touches end exactly

    expect(a.overlaps(b)).toBe(true);
    expect(b.overlaps(a)).toBe(true);
    // touching at boundary (end == start) should NOT be considered overlap per implementation (s1 < e2 && s2 < e1)
    expect(a.overlaps(c)).toBe(false);
  });

  it('durationMinutes rounds to nearest minute', () => {
    const base = futureDate(1, 10, 0);
    const s = new Date(base.getTime() + 30 * 1000); // +30s
    const e = new Date(base.getTime() + (2 * 60 * 1000 + 29 * 1000)); // +1m59s
    const res = DateTimeWindow.create(s.toISOString(), e.toISOString());
    expect(res.isSuccess).toBe(true);
    expect(res.getValue().durationMinutes).toBe(2);
  });
});
