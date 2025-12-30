import { describe, it, expect } from '@jest/globals';
import { VesselVisitExecutionLog } from '../../../../../domain/VesselVisitExecution/ValueObjects/VesselVisitExecutionLog.js';

describe('VesselVisitExecutionLog ValueObject', () => {
  it('creates a valid log from ISO string', () => {
    const iso = new Date().toISOString();
    const res = VesselVisitExecutionLog.createFromISO(iso, 'Note', 'user-1');
    expect(res.isSuccess).toBe(true);
    const vo = res.getValue();
    expect(vo.timestamp).toBe(iso);
    expect(vo.notes).toBe('Note');
    expect(vo.userId).toBe('user-1');
  });

  it('creates a valid log from Date', () => {
    const date = new Date();
    const res = VesselVisitExecutionLog.createFromDate(date, 'Note two', 'user-2');
    expect(res.isSuccess).toBe(true);
    const vo = res.getValue();
    expect(vo.userId).toBe('user-2');
    expect(vo.notes).toBe('Note two');
    // timestamp should be an ISO string parseable to same date
    expect(new Date(vo.timestamp).toISOString()).toBe(date.toISOString());
  });

  // changed: whitespace-only notes are treated as absent; VO creation succeeds and notes become empty string
  it('accepts whitespace-only notes and treats them as absent', () => {
    const iso = new Date().toISOString();
    const res = VesselVisitExecutionLog.createFromISO(iso, '   ', 'user-1');
    expect(res.isSuccess).toBe(true);
    const vo = res.getValue();
    // getter returns empty string when notes are null
    expect(vo.notes).toBe('');
  });

  it('fails when timestamp invalid', () => {
    const res = VesselVisitExecutionLog.createFromISO('not-a-date', 'Note', 'user-1');
    expect(res.isFailure).toBe(true);
  });

  it('fails when userId invalid', () => {
    const iso = new Date().toISOString();
    const res = VesselVisitExecutionLog.createFromISO(iso, 'Note', '');
    expect(res.isFailure).toBe(true);
  });
});
