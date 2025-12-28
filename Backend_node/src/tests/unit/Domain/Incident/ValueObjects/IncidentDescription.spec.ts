import { describe, it, expect } from '@jest/globals';
import { IncidentDescription } from '../../../../../domain/Incident/ValueObjects/IncidentDescription.js';

describe('IncidentDescription VO', () => {
  it('creates empty VO when undefined', () => {
    const res = IncidentDescription.create(undefined as any);
    expect(res.isSuccess).toBe(true);
    expect(res.getValue().value).toBe('');
  });

  it('trims and creates valid description', () => {
    const res = IncidentDescription.create('  hello world  ');
    expect(res.isSuccess).toBe(true);
    expect(res.getValue().value).toBe('hello world');
  });

  it('rejects too long description', () => {
    const long = 'A'.repeat(2001);
    const res = IncidentDescription.create(long);
    expect(res.isFailure).toBe(true);
  });
});
