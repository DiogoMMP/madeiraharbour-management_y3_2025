import { DateVO } from "../../../../../domain/Shared/Date.js";
import { describe, it, expect } from '@jest/globals';

describe('Date Value Object', () => {
  it('parses a valid future date string', () => {
    const today = new Date();
    const future = new Date(today.getFullYear() + 1, today.getMonth(), today.getDate());
    const dd = String(future.getDate()).padStart(2, '0');
    const mm = String(future.getMonth() + 1).padStart(2, '0');
    const yyyy = String(future.getFullYear());
    const s = `${dd}-${mm}-${yyyy}`;

    const res = DateVO.parse(s);
    expect(res.isSuccess).toBe(true);
    expect(res.getValue().toString()).toEqual(s);
  });

  it('rejects past dates', () => {
    const past = new Date(2000, 0, 1);
    const s = `${String(past.getDate()).padStart(2,'0')}-${String(past.getMonth()+1).padStart(2,'0')}-${past.getFullYear()}`;
    const res = DateVO.parse(s);
    expect(res.isSuccess).toBe(false);
  });

  it('tryParse returns null on invalid format', () => {
    const res = DateVO.tryParse('2020-01-01');
    expect(res).toBeNull();
  });

  it('createFromParts produces object for valid parts', () => {
    const today = new Date();
    const res = DateVO.createFromParts(today.getDate(), today.getMonth() + 1, today.getFullYear());
    expect(res.isSuccess).toBe(true);
    const vo = res.getValue();
    expect(vo.toString()).toEqual(`${String(today.getDate()).padStart(2,'0')}-${String(today.getMonth()+1).padStart(2,'0')}-${today.getFullYear()}`);
  });

  it('isBefore works correctly', () => {
    const today = new Date();
    // pick two consecutive future dates (one year in future to avoid past-date validation)
    const base = new Date(today.getFullYear() + 1, today.getMonth(), today.getDate());
    const next = new Date(base.getFullYear(), base.getMonth(), base.getDate() + 1);
    const a = DateVO.createFromParts(base.getDate(), base.getMonth() + 1, base.getFullYear()).getValue();
    const b = DateVO.createFromParts(next.getDate(), next.getMonth() + 1, next.getFullYear()).getValue();
    expect(a.isBefore(b)).toBe(true);
    expect(b.isBefore(a)).toBe(false);
  });
});
