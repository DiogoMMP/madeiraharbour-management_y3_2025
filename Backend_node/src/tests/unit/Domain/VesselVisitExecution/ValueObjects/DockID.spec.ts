import { describe, it, expect } from '@jest/globals';
import { DockID } from '../../../../../domain/VesselVisitExecution/ValueObjects/DockID.js';

describe('DockID ValueObject', () => {
  it('creates a valid DockID for D00001', () => {
    const res = DockID.create('D00001');
    expect(res.isSuccess).toBe(true);
    expect(res.getValue().value).toBe('D00001');
  });

  it('trims input and accepts padded value', () => {
    const res = DockID.create('  D00002  ');
    expect(res.isSuccess).toBe(true);
    expect(res.getValue().value).toBe('D00002');
  });

  it('fails when null or undefined', () => {
    // @ts-ignore - intentionally passing undefined to test guard
    const res = DockID.create(undefined as any);
    expect(res.isFailure).toBe(true);
  });

  it('fails when format invalid', () => {
    const res = DockID.create('X123');
    expect(res.isFailure).toBe(true);
  });
});
