/**
 * Unit tests for OperationPlanController GET methods
 *
 * Tests all GET controller methods in isolation with mocked service.
 */

import {describe, it, expect, beforeEach, jest} from '@jest/globals';
import type {Request, Response, NextFunction} from 'express';
import OperationPlanController from '../../../controllers/OperationPlanController.js';
import type IOperationPlanController from '../../../controllers/IControllers/IOperationPlanController.js';
import type IOperationPlanService from '../../../services/IServices/IOperationPlanService.js';

describe('OperationPlanController GET Methods Unit Tests', () => {
    let controller: IOperationPlanController;
    let mockService: jest.Mocked<IOperationPlanService>;
    let mockRequest: Partial<Request>;
    let mockResponse: Partial<Response>;
    let mockNext: NextFunction;

    const validOperationPlanDTO = {
        id: 'OP-2025-00001',
        imo: '1234567',
        day: {day: 20, month: 12, year: 2025},
        author: 'user-123',
        algorithm: 'Heuristic',
        docks: [{dockId: 'dock-1'}],
        resources: [{resourceId: 'crane-1', dockId: 'dock-1', assignedStaffId: 'staff-1'}],
        staff: [{staffId: 'staff-1', dockId: 'dock-1', assignedResourceId: 'crane-1'}],
        operations: [{
            imo: '1234567',
            operationType: 'Loading',
            dockId: 'dock-1',
            timeWindow: {startHour: 8, endHour: 12},
            assignedResourceId: 'crane-1',
            assignedStaffId: 'staff-1'
        }],
        createdAt: {day: 15, month: 12, year: 2025}
    };

    beforeEach(() => {
        mockService = {
            createOperationPlan: jest.fn(),
            generateFromCargoManifest: jest.fn(),
            getOperationPlanById: jest.fn(),
            getAllOperationPlans: jest.fn(),
            getOperationPlansByDateRange: jest.fn(),
            getOperationPlansByVvnImo: jest.fn(),
            getOperationPlansByDateAndVvnImo: jest.fn(),
            getOperationPlansByDay: jest.fn(),
            getVvnsWithoutPlan: jest.fn(),
            regeneratePlansForDay: jest.fn(),
            updateOperationPlan: jest.fn(),
        } as unknown as jest.Mocked<IOperationPlanService>;

        controller = new OperationPlanController(mockService);

        mockResponse = {
            status: jest.fn().mockReturnThis() as any,
            json: jest.fn().mockReturnThis() as any,
        };

        mockNext = jest.fn();
    });

    describe('getOperationPlanById', () => {
        it('should return 200 with plan when found', async () => {
            mockRequest = {params: {id: 'OP-2025-00001'}};

            mockService.getOperationPlanById.mockResolvedValueOnce({
                isFailure: false,
                isSuccess: true,
                getValue: () => validOperationPlanDTO,
                error: ''
            } as any);

            await controller.getOperationPlanById(
                mockRequest as Request,
                mockResponse as Response,
                mockNext
            );

            expect(mockService.getOperationPlanById).toHaveBeenCalledWith('OP-2025-00001');
            expect(mockResponse.status).toHaveBeenCalledWith(200);
            expect(mockResponse.json).toHaveBeenCalledWith(validOperationPlanDTO);
        });

        it('should return 404 when plan not found', async () => {
            mockRequest = {params: {id: 'OP-NONEXISTENT'}};

            mockService.getOperationPlanById.mockResolvedValueOnce({
                isFailure: true,
                isSuccess: false,
                error: 'OperationPlan not found with id=OP-NONEXISTENT',
                getValue: () => {
                    throw new Error('No value');
                }
            } as any);

            await controller.getOperationPlanById(
                mockRequest as Request,
                mockResponse as Response,
                mockNext
            );

            expect(mockResponse.status).toHaveBeenCalledWith(404);
            expect(mockResponse.json).toHaveBeenCalledWith({
                error: 'OperationPlan not found with id=OP-NONEXISTENT'
            });
        });

        it('should return 400 when id is missing', async () => {
            mockRequest = {params: {}};

            await controller.getOperationPlanById(
                mockRequest as Request,
                mockResponse as Response,
                mockNext
            );

            expect(mockResponse.status).toHaveBeenCalledWith(400);
            expect(mockResponse.json).toHaveBeenCalledWith({error: 'ID is required'});
            expect(mockService.getOperationPlanById).not.toHaveBeenCalled();
        });
    });

    describe('getAllOperationPlans', () => {
        it('should return 200 with all plans', async () => {
            const plans = [
                validOperationPlanDTO,
                {...validOperationPlanDTO, id: 'OP-2025-00002'}
            ];
            mockRequest = {};

            mockService.getAllOperationPlans.mockResolvedValueOnce({
                isFailure: false,
                isSuccess: true,
                getValue: () => plans,
                error: ''
            } as any);

            await controller.getAllOperationPlans(
                mockRequest as Request,
                mockResponse as Response,
                mockNext
            );

            expect(mockService.getAllOperationPlans).toHaveBeenCalled();
            expect(mockResponse.status).toHaveBeenCalledWith(200);
            expect(mockResponse.json).toHaveBeenCalledWith(plans);
        });

        it('should return 200 with empty array when no plans exist', async () => {
            mockRequest = {};

            mockService.getAllOperationPlans.mockResolvedValueOnce({
                isFailure: false,
                isSuccess: true,
                getValue: () => [],
                error: ''
            } as any);

            await controller.getAllOperationPlans(
                mockRequest as Request,
                mockResponse as Response,
                mockNext
            );

            expect(mockResponse.status).toHaveBeenCalledWith(200);
            expect(mockResponse.json).toHaveBeenCalledWith([]);
        });

        it('should return 500 when service fails', async () => {
            mockRequest = {};

            mockService.getAllOperationPlans.mockResolvedValueOnce({
                isFailure: true,
                isSuccess: false,
                error: 'Database connection error',
                getValue: () => {
                    throw new Error('No value');
                }
            } as any);

            await controller.getAllOperationPlans(
                mockRequest as Request,
                mockResponse as Response,
                mockNext
            );

            expect(mockResponse.status).toHaveBeenCalledWith(500);
            expect(mockResponse.json).toHaveBeenCalledWith({error: 'Database connection error'});
        });
    });

    describe('getOperationPlansByDateRange', () => {
        it('should return 200 with plans within date range', async () => {
            const plans = [validOperationPlanDTO];
            mockRequest = {
                query: {startDate: '2025-12-17', endDate: '2025-12-20'}
            };

            mockService.getOperationPlansByDateRange.mockResolvedValueOnce({
                isFailure: false,
                isSuccess: true,
                getValue: () => plans,
                error: ''
            } as any);

            await controller.getOperationPlansByDateRange(
                mockRequest as Request,
                mockResponse as Response,
                mockNext
            );

            expect(mockService.getOperationPlansByDateRange).toHaveBeenCalledWith(
                expect.any(Date),
                expect.any(Date)
            );
            expect(mockResponse.status).toHaveBeenCalledWith(200);
            expect(mockResponse.json).toHaveBeenCalledWith(plans);
        });

        it('should handle single day when endDate not provided', async () => {
            const plans = [validOperationPlanDTO];
            mockRequest = {
                query: {startDate: '2025-12-17'}
            };

            mockService.getOperationPlansByDateRange.mockResolvedValueOnce({
                isFailure: false,
                isSuccess: true,
                getValue: () => plans,
                error: ''
            } as any);

            await controller.getOperationPlansByDateRange(
                mockRequest as Request,
                mockResponse as Response,
                mockNext
            );

            expect(mockService.getOperationPlansByDateRange).toHaveBeenCalledWith(
                expect.any(Date),
                undefined
            );
            expect(mockResponse.status).toHaveBeenCalledWith(200);
        });

        it('should return 400 when startDate is missing', async () => {
            mockRequest = {query: {}};

            await controller.getOperationPlansByDateRange(
                mockRequest as Request,
                mockResponse as Response,
                mockNext
            );

            expect(mockResponse.status).toHaveBeenCalledWith(400);
            expect(mockResponse.json).toHaveBeenCalledWith({
                error: 'startDate query parameter is required'
            });
            expect(mockService.getOperationPlansByDateRange).not.toHaveBeenCalled();
        });

        it('should return 400 when startDate format is invalid', async () => {
            mockRequest = {
                query: {startDate: 'invalid-date'}
            };

            await controller.getOperationPlansByDateRange(
                mockRequest as Request,
                mockResponse as Response,
                mockNext
            );

            expect(mockResponse.status).toHaveBeenCalledWith(400);
            expect(mockResponse.json).toHaveBeenCalledWith({
                error: 'startDate must be a valid date in ISO format (YYYY-MM-DD)'
            });
        });

        it('should return 400 when endDate format is invalid', async () => {
            mockRequest = {
                query: {startDate: '2025-12-17', endDate: 'invalid-date'}
            };

            await controller.getOperationPlansByDateRange(
                mockRequest as Request,
                mockResponse as Response,
                mockNext
            );

            expect(mockResponse.status).toHaveBeenCalledWith(400);
            expect(mockResponse.json).toHaveBeenCalledWith({
                error: 'endDate must be a valid date in ISO format (YYYY-MM-DD)'
            });
        });

        it('should return 500 when service fails', async () => {
            mockRequest = {
                query: {startDate: '2025-12-17', endDate: '2025-12-20'}
            };

            mockService.getOperationPlansByDateRange.mockResolvedValueOnce({
                isFailure: true,
                isSuccess: false,
                error: 'Database error',
                getValue: () => {
                    throw new Error('No value');
                }
            } as any);

            await controller.getOperationPlansByDateRange(
                mockRequest as Request,
                mockResponse as Response,
                mockNext
            );

            expect(mockResponse.status).toHaveBeenCalledWith(500);
            expect(mockResponse.json).toHaveBeenCalledWith({error: 'Database error'});
        });
    });

    describe('getOperationPlansByVvnImo', () => {
        it('should return 200 with plans for specific IMO', async () => {
            const plans = [validOperationPlanDTO];
            mockRequest = {params: {imo: '1234567'}};

            mockService.getOperationPlansByVvnImo.mockResolvedValueOnce({
                isFailure: false,
                isSuccess: true,
                getValue: () => plans,
                error: ''
            } as any);

            await controller.getOperationPlansByVvnImo(
                mockRequest as Request,
                mockResponse as Response,
                mockNext
            );

            expect(mockService.getOperationPlansByVvnImo).toHaveBeenCalledWith('1234567');
            expect(mockResponse.status).toHaveBeenCalledWith(200);
            expect(mockResponse.json).toHaveBeenCalledWith(plans);
        });

        it('should return 400 when IMO is missing', async () => {
            mockRequest = {params: {}};

            await controller.getOperationPlansByVvnImo(
                mockRequest as Request,
                mockResponse as Response,
                mockNext
            );

            expect(mockResponse.status).toHaveBeenCalledWith(400);
            expect(mockResponse.json).toHaveBeenCalledWith({
                error: 'VVN IMO number is required'
            });
            expect(mockService.getOperationPlansByVvnImo).not.toHaveBeenCalled();
        });

        it('should return 400 when IMO format is invalid (too short)', async () => {
            mockRequest = {params: {imo: '123'}};

            await controller.getOperationPlansByVvnImo(
                mockRequest as Request,
                mockResponse as Response,
                mockNext
            );

            expect(mockResponse.status).toHaveBeenCalledWith(400);
            expect(mockResponse.json).toHaveBeenCalledWith({
                error: 'IMO must be a 7-digit number'
            });
            expect(mockService.getOperationPlansByVvnImo).not.toHaveBeenCalled();
        });

        it('should return 400 when IMO contains non-numeric characters', async () => {
            mockRequest = {params: {imo: '12345AB'}};

            await controller.getOperationPlansByVvnImo(
                mockRequest as Request,
                mockResponse as Response,
                mockNext
            );

            expect(mockResponse.status).toHaveBeenCalledWith(400);
            expect(mockResponse.json).toHaveBeenCalledWith({
                error: 'IMO must be a 7-digit number'
            });
        });

        it('should return 200 with empty array when no plans for IMO', async () => {
            mockRequest = {params: {imo: '9999999'}};

            mockService.getOperationPlansByVvnImo.mockResolvedValueOnce({
                isFailure: false,
                isSuccess: true,
                getValue: () => [],
                error: ''
            } as any);

            await controller.getOperationPlansByVvnImo(
                mockRequest as Request,
                mockResponse as Response,
                mockNext
            );

            expect(mockResponse.status).toHaveBeenCalledWith(200);
            expect(mockResponse.json).toHaveBeenCalledWith([]);
        });

        it('should return 500 when service fails', async () => {
            mockRequest = {params: {imo: '1234567'}};

            mockService.getOperationPlansByVvnImo.mockResolvedValueOnce({
                isFailure: true,
                isSuccess: false,
                error: 'Database error',
                getValue: () => {
                    throw new Error('No value');
                }
            } as any);

            await controller.getOperationPlansByVvnImo(
                mockRequest as Request,
                mockResponse as Response,
                mockNext
            );

            expect(mockResponse.status).toHaveBeenCalledWith(500);
            expect(mockResponse.json).toHaveBeenCalledWith({error: 'Database error'});
        });
    });

    describe('getOperationPlansByDateAndVvnImo', () => {
        it('should return 200 with plans for IMO within date range', async () => {
            const plans = [validOperationPlanDTO];
            mockRequest = {
                params: {imo: '1234567'},
                query: {startDate: '2025-12-17', endDate: '2025-12-20'}
            };

            mockService.getOperationPlansByDateAndVvnImo.mockResolvedValueOnce({
                isFailure: false,
                isSuccess: true,
                getValue: () => plans,
                error: ''
            } as any);

            await controller.getOperationPlansByDateAndVvnImo(
                mockRequest as Request,
                mockResponse as Response,
                mockNext
            );

            expect(mockService.getOperationPlansByDateAndVvnImo).toHaveBeenCalledWith(
                '1234567',
                expect.any(Date),
                expect.any(Date)
            );
            expect(mockResponse.status).toHaveBeenCalledWith(200);
            expect(mockResponse.json).toHaveBeenCalledWith(plans);
        });

        it('should handle single day when endDate not provided', async () => {
            const plans = [validOperationPlanDTO];
            mockRequest = {
                params: {imo: '1234567'},
                query: {startDate: '2025-12-17'}
            };

            mockService.getOperationPlansByDateAndVvnImo.mockResolvedValueOnce({
                isFailure: false,
                isSuccess: true,
                getValue: () => plans,
                error: ''
            } as any);

            await controller.getOperationPlansByDateAndVvnImo(
                mockRequest as Request,
                mockResponse as Response,
                mockNext
            );

            expect(mockService.getOperationPlansByDateAndVvnImo).toHaveBeenCalledWith(
                '1234567',
                expect.any(Date),
                undefined
            );
            expect(mockResponse.status).toHaveBeenCalledWith(200);
        });

        it('should return 400 when IMO is missing', async () => {
            mockRequest = {
                params: {},
                query: {startDate: '2025-12-17'}
            };

            await controller.getOperationPlansByDateAndVvnImo(
                mockRequest as Request,
                mockResponse as Response,
                mockNext
            );

            expect(mockResponse.status).toHaveBeenCalledWith(400);
            expect(mockResponse.json).toHaveBeenCalledWith({
                error: 'VVN IMO number is required'
            });
            expect(mockService.getOperationPlansByDateAndVvnImo).not.toHaveBeenCalled();
        });

        it('should return 400 when IMO format is invalid', async () => {
            mockRequest = {
                params: {imo: 'invalid'},
                query: {startDate: '2025-12-17'}
            };

            await controller.getOperationPlansByDateAndVvnImo(
                mockRequest as Request,
                mockResponse as Response,
                mockNext
            );

            expect(mockResponse.status).toHaveBeenCalledWith(400);
            expect(mockResponse.json).toHaveBeenCalledWith({
                error: 'IMO must be a 7-digit number'
            });
        });

        it('should return 400 when startDate is missing', async () => {
            mockRequest = {
                params: {imo: '1234567'},
                query: {}
            };

            await controller.getOperationPlansByDateAndVvnImo(
                mockRequest as Request,
                mockResponse as Response,
                mockNext
            );

            expect(mockResponse.status).toHaveBeenCalledWith(400);
            expect(mockResponse.json).toHaveBeenCalledWith({
                error: 'startDate query parameter is required'
            });
        });

        it('should return 400 when startDate format is invalid', async () => {
            mockRequest = {
                params: {imo: '1234567'},
                query: {startDate: 'invalid-date'}
            };

            await controller.getOperationPlansByDateAndVvnImo(
                mockRequest as Request,
                mockResponse as Response,
                mockNext
            );

            expect(mockResponse.status).toHaveBeenCalledWith(400);
            expect(mockResponse.json).toHaveBeenCalledWith({
                error: 'startDate must be a valid date in ISO format (YYYY-MM-DD)'
            });
        });

        it('should return 400 when endDate format is invalid', async () => {
            mockRequest = {
                params: {imo: '1234567'},
                query: {startDate: '2025-12-17', endDate: 'invalid-date'}
            };

            await controller.getOperationPlansByDateAndVvnImo(
                mockRequest as Request,
                mockResponse as Response,
                mockNext
            );

            expect(mockResponse.status).toHaveBeenCalledWith(400);
            expect(mockResponse.json).toHaveBeenCalledWith({
                error: 'endDate must be a valid date in ISO format (YYYY-MM-DD)'
            });
        });

        it('should return 200 with empty array when no matching plans', async () => {
            mockRequest = {
                params: {imo: '9999999'},
                query: {startDate: '2025-12-17', endDate: '2025-12-20'}
            };

            mockService.getOperationPlansByDateAndVvnImo.mockResolvedValueOnce({
                isFailure: false,
                isSuccess: true,
                getValue: () => [],
                error: ''
            } as any);

            await controller.getOperationPlansByDateAndVvnImo(
                mockRequest as Request,
                mockResponse as Response,
                mockNext
            );

            expect(mockResponse.status).toHaveBeenCalledWith(200);
            expect(mockResponse.json).toHaveBeenCalledWith([]);
        });

        it('should return 500 when service fails', async () => {
            mockRequest = {
                params: {imo: '1234567'},
                query: {startDate: '2025-12-17', endDate: '2025-12-20'}
            };

            mockService.getOperationPlansByDateAndVvnImo.mockResolvedValueOnce({
                isFailure: true,
                isSuccess: false,
                error: 'Database error',
                getValue: () => {
                    throw new Error('No value');
                }
            } as any);

            await controller.getOperationPlansByDateAndVvnImo(
                mockRequest as Request,
                mockResponse as Response,
                mockNext
            );

            expect(mockResponse.status).toHaveBeenCalledWith(500);
            expect(mockResponse.json).toHaveBeenCalledWith({error: 'Database error'});
        });
    });

    describe('getOperationPlansByDay', () => {
        it('should return 200 with plans for specific day', async () => {
            const plans = [validOperationPlanDTO];
            mockRequest = {
                query: {day: '17', month: '12', year: '2025'}
            };

            const mockGetByDay = jest.fn();
            (mockGetByDay.mockResolvedValueOnce as any)({
                isFailure: false,
                isSuccess: true,
                getValue: () => plans,
                error: ''
            });
            (mockService as any).getOperationPlansByDay = mockGetByDay;

            await controller.getOperationPlansByDay(
                mockRequest as Request,
                mockResponse as Response,
                mockNext
            );

            expect(mockGetByDay).toHaveBeenCalledWith({
                day: 17,
                month: 12,
                year: 2025
            });
            expect(mockResponse.status).toHaveBeenCalledWith(200);
            expect(mockResponse.json).toHaveBeenCalledWith(plans);
        });

        it('should return 400 when day is missing', async () => {
            mockRequest = {
                query: {month: '12', year: '2025'}
            };

            await controller.getOperationPlansByDay(
                mockRequest as Request,
                mockResponse as Response,
                mockNext
            );

            expect(mockResponse.status).toHaveBeenCalledWith(400);
            expect(mockResponse.json).toHaveBeenCalledWith({
                error: 'day, month, and year query parameters are required and must be numbers'
            });
        });

        it('should return 400 when date values are invalid', async () => {
            mockRequest = {
                query: {day: '32', month: '12', year: '2025'}
            };

            await controller.getOperationPlansByDay(
                mockRequest as Request,
                mockResponse as Response,
                mockNext
            );

            expect(mockResponse.status).toHaveBeenCalledWith(400);
            expect(mockResponse.json).toHaveBeenCalledWith({
                error: 'Invalid date values'
            });
        });

        it('should return 400 when month is out of range', async () => {
            mockRequest = {
                query: {day: '17', month: '13', year: '2025'}
            };

            await controller.getOperationPlansByDay(
                mockRequest as Request,
                mockResponse as Response,
                mockNext
            );

            expect(mockResponse.status).toHaveBeenCalledWith(400);
            expect(mockResponse.json).toHaveBeenCalledWith({
                error: 'Invalid date values'
            });
        });

        it('should return 200 with empty array when no plans for that day', async () => {
            mockRequest = {
                query: {day: '25', month: '12', year: '2025'}
            };

            const mockGetByDay = jest.fn();
            (mockGetByDay.mockResolvedValueOnce as any)({
                isFailure: false,
                isSuccess: true,
                getValue: () => [],
                error: ''
            });
            (mockService as any).getOperationPlansByDay = mockGetByDay;

            await controller.getOperationPlansByDay(
                mockRequest as Request,
                mockResponse as Response,
                mockNext
            );

            expect(mockResponse.status).toHaveBeenCalledWith(200);
            expect(mockResponse.json).toHaveBeenCalledWith([]);
        });

        it('should return 500 when service fails', async () => {
            mockRequest = {
                query: {day: '17', month: '12', year: '2025'}
            };

            const mockGetByDay = jest.fn();
            (mockGetByDay.mockResolvedValueOnce as any)({
                isFailure: true,
                isSuccess: false,
                error: 'Database error',
                getValue: () => {
                    throw new Error('No value');
                }
            });
            (mockService as any).getOperationPlansByDay = mockGetByDay;

            await controller.getOperationPlansByDay(
                mockRequest as Request,
                mockResponse as Response,
                mockNext
            );

            expect(mockResponse.status).toHaveBeenCalledWith(500);
            expect(mockResponse.json).toHaveBeenCalledWith({error: 'Database error'});
        });
    });
});

