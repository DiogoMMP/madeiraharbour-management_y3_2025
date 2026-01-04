import { describe, it, expect, jest, beforeEach } from '@jest/globals';
import type { Request, Response, NextFunction } from 'express';
import ComplementaryTaskRecordController from '../../../../controllers/ComplementaryTaskRecordController.js';
import { Result } from '../../../../core/logic/Result.js';

describe('ComplementaryTaskRecordController - gets', () => {
  let controller: ComplementaryTaskRecordController;
  let mockService: any;
  let mockLogger: any;
  let mockRequest: Partial<Request>;
  let mockResponse: Partial<Response>;
  let mockNext: NextFunction;

  beforeEach(() => {
    mockService = {
      getAllTasks: jest.fn(),
      getTaskById: jest.fn(),
      getTasksByStatus: jest.fn(),
      getTasksByVVE: jest.fn(),
      getTasksByCategory: jest.fn(),
      getActiveBlockingTasks: jest.fn(),
      getActiveBlockingTasksByVVE: jest.fn(),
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

  describe('getAllTasks', () => {
    it('should return all tasks without filters', async () => {
      const tasks = [{ taskRecordId: 'TR-2026-00001' }, { taskRecordId: 'TR-2026-00002' }];
      mockService.getAllTasks.mockResolvedValue(Result.ok(tasks));

      await controller.getAllTasks(mockRequest as Request, mockResponse as Response, mockNext);

      expect(mockService.getAllTasks).toHaveBeenCalled();
      expect(mockResponse.status).toHaveBeenCalledWith(200);
      expect(mockResponse.json).toHaveBeenCalledWith({ count: 2, data: tasks });
    });

    it('should filter by status when provided', async () => {
      const tasks = [{ taskRecordId: 'TR-2026-00001', status: 'InProgress' }];
      mockRequest.query = { status: 'InProgress' };
      mockService.getTasksByStatus.mockResolvedValue(Result.ok(tasks));

      await controller.getAllTasks(mockRequest as Request, mockResponse as Response, mockNext);

      expect(mockService.getTasksByStatus).toHaveBeenCalledWith('InProgress');
      expect(mockResponse.status).toHaveBeenCalledWith(200);
      expect(mockResponse.json).toHaveBeenCalledWith({ count: 1, data: tasks });
    });

    it('should filter by vveId when provided', async () => {
      const tasks = [{ taskRecordId: 'TR-2026-00001' }];
      mockRequest.query = { vveId: '2026-APRAM-VVE000001' };
      mockService.getTasksByVVE.mockResolvedValue(Result.ok(tasks));

      await controller.getAllTasks(mockRequest as Request, mockResponse as Response, mockNext);

      expect(mockService.getTasksByVVE).toHaveBeenCalledWith('2026-APRAM-VVE000001');
      expect(mockResponse.status).toHaveBeenCalledWith(200);
      expect(mockResponse.json).toHaveBeenCalledWith({ count: 1, data: tasks });
    });

    it('should filter by categoryId when provided', async () => {
      const tasks = [{ taskRecordId: 'TR-2026-00001' }];
      mockRequest.query = { categoryId: 'CTC001' };
      mockService.getTasksByCategory.mockResolvedValue(Result.ok(tasks));

      await controller.getAllTasks(mockRequest as Request, mockResponse as Response, mockNext);

      expect(mockService.getTasksByCategory).toHaveBeenCalledWith('CTC001');
      expect(mockResponse.status).toHaveBeenCalledWith(200);
      expect(mockResponse.json).toHaveBeenCalledWith({ count: 1, data: tasks });
    });

    it('should return 500 when service fails', async () => {
      mockService.getAllTasks.mockResolvedValue(Result.fail('db error'));

      await controller.getAllTasks(mockRequest as Request, mockResponse as Response, mockNext);

      expect(mockResponse.status).toHaveBeenCalledWith(500);
      expect(mockResponse.json).toHaveBeenCalledWith({ error: 'db error' });
    });
  });

  describe('getTaskById', () => {
    it('should return task by id', async () => {
      const task = { taskRecordId: 'TR-2026-00001' };
      mockRequest.params = { id: 'TR-2026-00001' };
      mockService.getTaskById.mockResolvedValue(Result.ok(task));

      await controller.getTaskById(mockRequest as Request, mockResponse as Response, mockNext);

      expect(mockService.getTaskById).toHaveBeenCalledWith('TR-2026-00001');
      expect(mockResponse.status).toHaveBeenCalledWith(200);
      expect(mockResponse.json).toHaveBeenCalledWith(task);
    });

    it('should return 400 if id is missing', async () => {
      mockRequest.params = {};

      await controller.getTaskById(mockRequest as Request, mockResponse as Response, mockNext);

      expect(mockResponse.status).toHaveBeenCalledWith(400);
      expect(mockResponse.json).toHaveBeenCalledWith({ error: 'Task ID is required' });
    });

    it('should return 404 if task not found', async () => {
      mockRequest.params = { id: 'TR-2026-99999' };
      mockService.getTaskById.mockResolvedValue(Result.fail('Task not found'));

      await controller.getTaskById(mockRequest as Request, mockResponse as Response, mockNext);

      expect(mockResponse.status).toHaveBeenCalledWith(404);
      expect(mockResponse.json).toHaveBeenCalledWith({ error: 'Task not found' });
    });
  });

  describe('getActiveBlockingTasks', () => {
    it('should return active blocking tasks', async () => {
      const tasks = [{ taskRecordId: 'TR-2026-00001', executionMode: 'Blocking' }];
      mockService.getActiveBlockingTasks.mockResolvedValue(Result.ok(tasks));

      await controller.getActiveBlockingTasks(mockRequest as Request, mockResponse as Response, mockNext);

      expect(mockService.getActiveBlockingTasks).toHaveBeenCalled();
      expect(mockResponse.status).toHaveBeenCalledWith(200);
      expect(mockResponse.json).toHaveBeenCalledWith({ count: 1, data: tasks });
    });

    it('should filter by vveId when provided', async () => {
      const tasks = [{ taskRecordId: 'TR-2026-00001' }];
      mockRequest.query = { vveId: '2026-APRAM-VVE000001' };
      mockService.getActiveBlockingTasksByVVE.mockResolvedValue(Result.ok(tasks));

      await controller.getActiveBlockingTasks(mockRequest as Request, mockResponse as Response, mockNext);

      expect(mockService.getActiveBlockingTasksByVVE).toHaveBeenCalledWith('2026-APRAM-VVE000001');
      expect(mockResponse.status).toHaveBeenCalledWith(200);
      expect(mockResponse.json).toHaveBeenCalledWith({ count: 1, data: tasks });
    });

    it('should return 500 when service fails', async () => {
      mockService.getActiveBlockingTasks.mockResolvedValue(Result.fail('db error'));

      await controller.getActiveBlockingTasks(mockRequest as Request, mockResponse as Response, mockNext);

      expect(mockResponse.status).toHaveBeenCalledWith(500);
      expect(mockResponse.json).toHaveBeenCalledWith({ error: 'db error' });
    });
  });
});

