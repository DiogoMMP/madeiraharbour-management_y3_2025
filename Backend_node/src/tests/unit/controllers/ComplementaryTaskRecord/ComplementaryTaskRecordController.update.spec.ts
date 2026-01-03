import { describe, it, expect, jest, beforeEach } from '@jest/globals';
import type { Request, Response, NextFunction } from 'express';
import ComplementaryTaskRecordController from '../../../../controllers/ComplementaryTaskRecordController.js';
import { Result } from '../../../../core/logic/Result.js';

describe('ComplementaryTaskRecordController - update', () => {
  let controller: ComplementaryTaskRecordController;
  let mockService: any;
  let mockLogger: any;
  let mockRequest: Partial<Request>;
  let mockResponse: Partial<Response>;
  let mockNext: NextFunction;

  beforeEach(() => {
    mockService = {
      updateTask: jest.fn(),
      updateTaskStatus: jest.fn(),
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

  describe('updateTask', () => {
    it('should update task successfully', async () => {
      const updatedTask = { taskRecordId: 'TR-2026-00001', notes: 'Updated' };
      mockRequest.params = { id: 'TR-2026-00001' };
      mockRequest.body = { notes: 'Updated' };
      mockService.updateTask.mockResolvedValue(Result.ok(updatedTask));

      await controller.updateTask(mockRequest as Request, mockResponse as Response, mockNext);

      expect(mockService.updateTask).toHaveBeenCalledWith('TR-2026-00001', { notes: 'Updated' });
      expect(mockResponse.status).toHaveBeenCalledWith(200);
      expect(mockResponse.json).toHaveBeenCalledWith({
        message: 'Task updated successfully',
        data: updatedTask,
      });
    });

    it('should return 400 if id is missing', async () => {
      mockRequest.params = {};

      await controller.updateTask(mockRequest as Request, mockResponse as Response, mockNext);

      expect(mockResponse.status).toHaveBeenCalledWith(400);
      expect(mockResponse.json).toHaveBeenCalledWith({ error: 'Task ID is required' });
    });

    it('should return 400 when service fails', async () => {
      mockRequest.params = { id: 'TR-2026-00001' };
      mockRequest.body = { notes: 'Updated' };
      mockService.updateTask.mockResolvedValue(Result.fail('Validation error'));

      await controller.updateTask(mockRequest as Request, mockResponse as Response, mockNext);

      expect(mockResponse.status).toHaveBeenCalledWith(400);
      expect(mockResponse.json).toHaveBeenCalledWith({ error: 'Validation error' });
    });
  });

  describe('updateTaskStatus', () => {
    it('should update task status successfully', async () => {
      const updatedTask = { taskRecordId: 'TR-2026-00001', status: 'Completed' };
      mockRequest.params = { id: 'TR-2026-00001' };
      mockRequest.body = { status: 'Completed' };
      mockService.updateTaskStatus.mockResolvedValue(Result.ok(updatedTask));

      await controller.updateTaskStatus(mockRequest as Request, mockResponse as Response, mockNext);

      expect(mockService.updateTaskStatus).toHaveBeenCalledWith('TR-2026-00001', { status: 'Completed' });
      expect(mockResponse.status).toHaveBeenCalledWith(200);
      expect(mockResponse.json).toHaveBeenCalledWith({
        message: 'Task status updated successfully',
        data: updatedTask,
      });
    });

    it('should return 400 if id is missing', async () => {
      mockRequest.params = {};

      await controller.updateTaskStatus(mockRequest as Request, mockResponse as Response, mockNext);

      expect(mockResponse.status).toHaveBeenCalledWith(400);
      expect(mockResponse.json).toHaveBeenCalledWith({ error: 'Task ID is required' });
    });

    it('should return 400 when service fails', async () => {
      mockRequest.params = { id: 'TR-2026-00001' };
      mockRequest.body = { status: 'Completed' };
      mockService.updateTaskStatus.mockResolvedValue(Result.fail('Invalid transition'));

      await controller.updateTaskStatus(mockRequest as Request, mockResponse as Response, mockNext);

      expect(mockResponse.status).toHaveBeenCalledWith(400);
      expect(mockResponse.json).toHaveBeenCalledWith({ error: 'Invalid transition' });
    });
  });
});

