/**
 * Unit tests for VesselVisitExecution Domain Entity
 *
 * Tests the domain entity creation and business rules validation.
 */

import {describe, it, expect, beforeEach} from '@jest/globals';
import {VesselVisitExecution} from '../../../../../domain/VesselVisitExecution/Entities/VesselVisitExecution.js';
import {UniqueEntityID} from '../../../../../core/domain/UniqueEntityID.js';

// helper to produce future dates
const futureDate = (days = 1, hours = 0, minutes = 0) => {
  const now = Date.now();
  const ms = ((days * 24 + hours) * 60 + minutes) * 60000;
  return new Date(now + ms);
};

describe('VesselVisitExecution Entity', () => {
    let validVvnId: string;
    let validVesselIMO: string;
    let validArrivalTime: Date;
    let validUserId: string;
    let validStatus: string;

    beforeEach(() => {
        validVvnId = '2025-APRAM-000005';
        validVesselIMO = '2345674';
        validArrivalTime = futureDate(1,14,30);
        validUserId = 'user123';
        validStatus = 'InProgress';
    });

    describe('create - Valid VesselVisitExecution', () => {
        it('should create valid VVE with all required fields', () => {
            const result = VesselVisitExecution.create({
                vvnId: validVvnId,
                vesselIMO: validVesselIMO,
                arrivalTime: validArrivalTime,
                userId: validUserId,
                status: validStatus
            });

            expect(result.isSuccess).toBe(true);
            const vve = result.getValue();
            expect(vve.vvnId).toBe(validVvnId);
            expect(vve.vesselIMO).toBe(validVesselIMO);
            expect(vve.arrivalTime).toEqual(validArrivalTime);
            expect(vve.userId).toBe(validUserId);
            expect(vve.status).toBe(validStatus);
        });

        it('should create VVE with default status "InProgress" when not provided', () => {
            const result = VesselVisitExecution.create({
                vesselIMO: validVesselIMO,
                vvnId: validVvnId,
                arrivalTime: validArrivalTime,
                userId: validUserId
            });

            expect(result.isSuccess).toBe(true);
            const vve = result.getValue();
            expect(vve.status).toBe('InProgress');
        });

        it('should create VVE with provided UniqueEntityID', () => {
            const id = new UniqueEntityID('2025-APRAM-VVE000001');
            const result = VesselVisitExecution.create({
                vesselIMO: validVesselIMO,
                vvnId: validVvnId,
                arrivalTime: validArrivalTime,
                userId: validUserId,
                status: validStatus
            }, id);

            expect(result.isSuccess).toBe(true);
            const vve = result.getValue();
            expect(vve.id.toString()).toBe('2025-APRAM-VVE000001');
        });

        it('should create VVE with different status values', () => {
            const statuses = ['InProgress', 'Completed', 'Cancelled'];

            statuses.forEach(status => {
                const result = VesselVisitExecution.create({
                    vesselIMO: validVesselIMO,
                    vvnId: validVvnId,
                    arrivalTime: validArrivalTime,
                    userId: validUserId,
                    status: status
                });

                expect(result.isSuccess).toBe(true);
                expect(result.getValue().status).toBe(status);
            });
        });
    });

    describe('create - Business Rules Validation', () => {
        it('should fail when vvnId is null', () => {
            const result = VesselVisitExecution.create({
                vesselIMO: validVesselIMO,
                vvnId: null as any,
                arrivalTime: validArrivalTime,
                userId: validUserId,
                status: validStatus
            });

            expect(result.isFailure).toBe(true);
            expect(result.error).toContain('vvnId');
        });

        it('should fail when vvnId is undefined', () => {
            const result = VesselVisitExecution.create({
                vesselIMO: validVesselIMO,
                vvnId: undefined as any,
                arrivalTime: validArrivalTime,
                userId: validUserId,
                status: validStatus
            });

            expect(result.isFailure).toBe(true);
            expect(result.error).toContain('vvnId');
        });

        it('should fail when arrivalTime is null', () => {
            const result = VesselVisitExecution.create({
                vesselIMO: validVesselIMO,
                vvnId: validVvnId,
                arrivalTime: null as any,
                userId: validUserId,
                status: validStatus
            });

            expect(result.isFailure).toBe(true);
            expect(result.error).toContain('arrivalTime');
        });

        it('should fail when arrivalTime is undefined', () => {
            const result = VesselVisitExecution.create({
                vesselIMO: validVesselIMO,
                vvnId: validVvnId,
                arrivalTime: undefined as any,
                userId: validUserId,
                status: validStatus
            });

            expect(result.isFailure).toBe(true);
            expect(result.error).toContain('arrivalTime');
        });

        it('should fail when arrivalTime is invalid date', () => {
            const result = VesselVisitExecution.create({
                vesselIMO: validVesselIMO,
                vvnId: validVvnId,
                arrivalTime: new Date('invalid'),
                userId: validUserId,
                status: validStatus
            });

            expect(result.isFailure).toBe(true);
            expect(result.error).toContain('valid Date');
        });

        it('should fail when userId is null', () => {
            const result = VesselVisitExecution.create({
                vesselIMO: validVesselIMO,
                vvnId: validVvnId,
                arrivalTime: validArrivalTime,
                userId: null as any,
                status: validStatus
            });

            expect(result.isFailure).toBe(true);
            expect(result.error).toContain('userId');
        });

        it('should fail when userId is undefined', () => {
            const result = VesselVisitExecution.create({
                vesselIMO: validVesselIMO,
                vvnId: validVvnId,
                arrivalTime: validArrivalTime,
                userId: undefined as any,
                status: validStatus
            });

            expect(result.isFailure).toBe(true);
            expect(result.error).toContain('userId');
        });
    });

    describe('Getters', () => {
        it('should return correct vvnId', () => {
            const vve = VesselVisitExecution.create({
                vesselIMO: validVesselIMO,
                vvnId: validVvnId,
                arrivalTime: validArrivalTime,
                userId: validUserId,
                status: validStatus
            }).getValue();

            expect(vve.vvnId).toBe(validVvnId);
        });

        it('should return correct arrivalTime', () => {
            const vve = VesselVisitExecution.create({
                vesselIMO: validVesselIMO,
                vvnId: validVvnId,
                arrivalTime: validArrivalTime,
                userId: validUserId,
                status: validStatus
            }).getValue();

            expect(vve.arrivalTime).toEqual(validArrivalTime);
        });

        it('should return correct userId', () => {
            const vve = VesselVisitExecution.create({
                vesselIMO: validVesselIMO,
                vvnId: validVvnId,
                arrivalTime: validArrivalTime,
                userId: validUserId,
                status: validStatus
            }).getValue();

            expect(vve.userId).toBe(validUserId);
        });

        it('should return correct status', () => {
            const vve = VesselVisitExecution.create({
                vesselIMO: validVesselIMO,
                vvnId: validVvnId,
                arrivalTime: validArrivalTime,
                userId: validUserId,
                status: validStatus
            }).getValue();

            expect(vve.status).toBe(validStatus);
        });
    });
});

