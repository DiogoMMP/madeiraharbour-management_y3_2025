import { describe, it, expect, jest, beforeEach } from '@jest/globals';
import type { Request, Response, NextFunction } from 'express';
import ComplementaryTaskRecordController from '../../../../controllers/ComplementaryTaskRecordController.js';
import { Result } from '../../../../core/logic/Result.js';

describe('ComplementaryTaskRecordController - create', () => {
  let controller: ComplementaryTaskRecordController;
  let mockService: any;
  let mockLogger: any;
  let mockRequest: Partial<Request>;
  let mockResponse: Partial<Response>;
  let mockNext: NextFunction;

  beforeEach(() => {
    mockService = {
      createTask: jest.fn(),
    };

    mockLogger = {
      info: jest.fn(),
      error: jest.fn(),
      debug: jest.fn(),
      warn: jest.fn(),
    };

    controller = new ComplementaryTaskRecordController(mockService, mockLogger);

    mockRequest = { body: {}, params: {}, query: {} };
    mockResponse = {
      status: jest.fn().mockReturnThis() as any,
      json: jest.fn().mockReturnThis() as any,
    };
    mockNext = jest.fn() as NextFunction;
  });

  describe('createTask', () => {
    it('should create task successfully', async () => {
      const taskDTO = {
        taskCategoryId: 'CTC001',
        vveId: '2026-APRAM-VVE000001',
        createdBy: 'user123',
        assignedStaff: ['staff1'],
        startTime: '2026-01-03T10:00:00Z',
        endTime: '2026-01-03T12:00:00Z',
        executionMode: 'Parallel',
      };

      const createdTask = {
        taskRecordId: 'TR-2026-00001',
        ...taskDTO,
      };

      mockRequest.body = taskDTO;
      mockService.createTask.mockResolvedValue(Result.ok(createdTask));

      await controller.createTask(mockRequest as Request, mockResponse as Response, mockNext);

      expect(mockService.createTask).toHaveBeenCalledWith(taskDTO);
      expect(mockResponse.status).toHaveBeenCalledWith(201);
      expect(mockResponse.json).toHaveBeenCalledWith({
        message: 'Complementary task created successfully',
        data: createdTask,
      });
    });

    it('should return 400 on validation error', async () => {
      mockRequest.body = { invalidField: 'test' };
      mockService.createTask.mockResolvedValue(Result.fail('Validation error'));

      await controller.createTask(mockRequest as Request, mockResponse as Response, mockNext);

      expect(mockResponse.status).toHaveBeenCalledWith(400);
      expect(mockResponse.json).toHaveBeenCalledWith({ error: 'Validation error' });
    });

    it('should call next on exception', async () => {
      mockRequest.body = { any: 'thing' };
      mockService.createTask.mockRejectedValue(new Error('boom'));

      await controller.createTask(mockRequest as Request, mockResponse as Response, mockNext);

      expect(mockNext).toHaveBeenCalled();
    });
  });
});

