import { describe, it, expect } from '@jest/globals';
import {DateTimeWindow} from "../../../../../domain/VesselVisitExecution/ValueObjects/DateTimeWindow";
import {OperationVVE, OperationVVEStatus} from "../../../../../domain/VesselVisitExecution/ValueObjects/OperationVVE";


// helper to produce future dates for tests (days,hours,minutes ahead of now)
const futureDate = (days = 1, hours = 0, minutes = 0) => {
  const now = Date.now();
  const ms = ((days * 24 + hours) * 60 + minutes) * 60000;
  return new Date(now + ms);
};

describe('OperationVVE Value Object', () => {
  it('creates valid OperationVVE with free-text operationType and valid IMO', () => {
    const start = futureDate(1, 10, 0);
    const end = futureDate(1, 11, 0);
    const dt = DateTimeWindow.createFromDate(start, end).getValue();

    const res = OperationVVE.create({
      imo: '1234567',
      operationType: 'Custom operation text',
      dockId: 'D0001',
      timeWindow: dt,
      status: OperationVVEStatus.Started
    });

    expect(res.isSuccess).toBe(true);
    const op = res.getValue();
    expect(op.imo).toBe('1234567');
    expect(op.operationType).toBe('Custom operation text');
    expect(op.status).toBe(OperationVVEStatus.Started);
  });

  it('fails for invalid IMO', () => {
    const start = futureDate(1, 10, 0);
    const end = futureDate(1, 11, 0);
    const dt = DateTimeWindow.createFromDate(start, end).getValue();

    const res = OperationVVE.create({
      imo: 'ABC',
      operationType: 'Op',
      dockId: 'D1',
      timeWindow: dt,
      status: OperationVVEStatus.Started
    });

    expect(res.isFailure).toBe(true);
  });

  it('detects overlaps correctly', () => {
    const aStart = futureDate(1, 10, 0);
    const aEnd = futureDate(1, 11, 0);
    const bStart = futureDate(1, 10, 30);
    const bEnd = futureDate(1, 11, 30);

    const a = OperationVVE.create({
      imo: '1234567',
      operationType: 'A',
      dockId: 'D1',
      timeWindow: DateTimeWindow.createFromDate(aStart, aEnd).getValue(),
      status: OperationVVEStatus.Started
    }).getValue();

    const b = OperationVVE.create({
      imo: '1234567',
      operationType: 'B',
      dockId: 'D1',
      timeWindow: DateTimeWindow.createFromDate(bStart, bEnd).getValue(),
      status: OperationVVEStatus.Started
    }).getValue();

    expect(a.overlaps(b)).toBe(true);
    expect(b.overlaps(a)).toBe(true);
  });

  it('time-window overlap logic is time-based even if docks differ (domain conflict filtering handled elsewhere)', () => {
    const aStart = futureDate(1, 10, 0);
    const aEnd = futureDate(1, 11, 0);
    const bStart = futureDate(1, 10, 30);
    const bEnd = futureDate(1, 11, 30);

    const a = OperationVVE.create({
      imo: '1234567',
      operationType: 'A',
      dockId: 'D1',
      timeWindow: DateTimeWindow.createFromDate(aStart, aEnd).getValue(),
      status: OperationVVEStatus.Started
    }).getValue();

    const b = OperationVVE.create({
      imo: '1234567',
      operationType: 'B',
      dockId: 'D2',
      timeWindow: DateTimeWindow.createFromDate(bStart, bEnd).getValue(),
      status: OperationVVEStatus.Started
    }).getValue();

    // overlaps() only checks time window; repo/service conflict logic must filter by dock/resource/staff
    expect(a.overlaps(b)).toBe(true);
  });

  it('fails when operationType is empty', () => {
    const start = futureDate(1, 10, 0);
    const end = futureDate(1, 11, 0);
    const dt = DateTimeWindow.createFromDate(start, end).getValue();

    const res = OperationVVE.create({
      imo: '1234567',
      operationType: '   ',
      dockId: 'D1',
      timeWindow: dt,
      status: OperationVVEStatus.Started
    });

    expect(res.isFailure).toBe(true);
  });

  it('fails when timeWindow is missing or invalid', () => {
    const res = OperationVVE.create({
      imo: '1234567',
      operationType: 'Op',
      dockId: 'D1',
      // @ts-ignore - simulate missing timeWindow
      timeWindow: null,
      status: OperationVVEStatus.Started
    } as any);

    expect(res.isFailure).toBe(true);
  });

  it('exposes timeWindow duration via the OperationVVE instance', () => {
    const start = futureDate(1, 9, 0);
    const end = futureDate(1, 9, 45);
    const dt = DateTimeWindow.createFromDate(start, end).getValue();

    const res = OperationVVE.create({
      imo: '1234567',
      operationType: 'Op',
      dockId: 'D1',
      timeWindow: dt,
      status: OperationVVEStatus.Started
    });
    expect(res.isSuccess).toBe(true);
    const op = res.getValue();
    expect(op.timeWindow.durationMinutes).toBe(45);
  });
});
