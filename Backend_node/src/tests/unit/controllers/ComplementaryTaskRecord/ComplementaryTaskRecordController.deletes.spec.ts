import { describe, it, expect, jest, beforeEach } from '@jest/globals';
import type { Request, Response, NextFunction } from 'express';
import ComplementaryTaskRecordController from '../../../../controllers/ComplementaryTaskRecordController.js';
import { Result } from '../../../../core/logic/Result.js';

describe('ComplementaryTaskRecordController - deletes', () => {
  let controller: ComplementaryTaskRecordController;
  let mockService: any;
  let mockLogger: any;
  let mockRequest: Partial<Request>;
  let mockResponse: Partial<Response>;
  let mockNext: NextFunction;

  beforeEach(() => {
    mockService = {
      cancelTask: jest.fn(),
      deleteTask: jest.fn(),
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

  describe('cancelTask', () => {
    it('should cancel task successfully', async () => {
      const cancelledTask = { taskRecordId: 'TR-2026-00001', status: 'Cancelled' };
      mockRequest.params = { id: 'TR-2026-00001' };
      mockService.cancelTask.mockResolvedValue(Result.ok(cancelledTask));

      await controller.cancelTask(mockRequest as Request, mockResponse as Response, mockNext);

      expect(mockService.cancelTask).toHaveBeenCalledWith('TR-2026-00001');
      expect(mockResponse.status).toHaveBeenCalledWith(200);
      expect(mockResponse.json).toHaveBeenCalledWith({
        message: 'Task cancelled successfully',
        data: cancelledTask,
      });
    });

    it('should return 400 if id is missing', async () => {
      mockRequest.params = {};

      await controller.cancelTask(mockRequest as Request, mockResponse as Response, mockNext);

      expect(mockResponse.status).toHaveBeenCalledWith(400);
      expect(mockResponse.json).toHaveBeenCalledWith({ error: 'Task ID is required' });
    });

    it('should return 400 if cancellation fails', async () => {
      mockRequest.params = { id: 'TR-2026-00001' };
      mockService.cancelTask.mockResolvedValue(Result.fail('Cannot cancel completed task'));

      await controller.cancelTask(mockRequest as Request, mockResponse as Response, mockNext);

      expect(mockResponse.status).toHaveBeenCalledWith(400);
      expect(mockResponse.json).toHaveBeenCalledWith({ error: 'Cannot cancel completed task' });
    });
  });

  describe('deleteTask', () => {
    it('should delete task successfully', async () => {
      mockRequest.params = { id: 'TR-2026-00001' };
      mockService.deleteTask.mockResolvedValue(Result.ok(undefined));

      await controller.deleteTask(mockRequest as Request, mockResponse as Response, mockNext);

      expect(mockService.deleteTask).toHaveBeenCalledWith('TR-2026-00001');
      expect(mockResponse.status).toHaveBeenCalledWith(200);
      expect(mockResponse.json).toHaveBeenCalledWith({ message: 'Task deleted successfully' });
    });

    it('should return 400 if id is missing', async () => {
      mockRequest.params = {};

      await controller.deleteTask(mockRequest as Request, mockResponse as Response, mockNext);

      expect(mockResponse.status).toHaveBeenCalledWith(400);
      expect(mockResponse.json).toHaveBeenCalledWith({ error: 'Task ID is required' });
    });

    it('should return 400 if deletion fails', async () => {
      mockRequest.params = { id: 'TR-2026-00001' };
      mockService.deleteTask.mockResolvedValue(Result.fail('Can only delete cancelled tasks'));

      await controller.deleteTask(mockRequest as Request, mockResponse as Response, mockNext);

      expect(mockResponse.status).toHaveBeenCalledWith(400);
      expect(mockResponse.json).toHaveBeenCalledWith({ error: 'Can only delete cancelled tasks' });
    });
  });
});

