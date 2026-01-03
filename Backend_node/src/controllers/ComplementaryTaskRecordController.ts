import type { Request, Response, NextFunction } from 'express';
import { Service, Inject } from 'typedi';
import type IComplementaryTaskRecordController from './IControllers/IComplementaryTaskRecordController.js';
import type IComplementaryTaskRecordService from '../services/IServices/IComplementaryTaskRecordService.js';

@Service()
export default class ComplementaryTaskRecordController implements IComplementaryTaskRecordController {
  constructor(
    @Inject('ComplementaryTaskRecordService') private taskService: IComplementaryTaskRecordService,
    @Inject('logger') private logger: any
  ) {}

  public async createTask(req: Request, res: Response, next: NextFunction): Promise<Response | void> {
    try {
      this.logger.info('ComplementaryTaskRecordController: Creating new task');
      this.logger.debug('ComplementaryTaskRecordController: Request body: %o', req.body);

      const result = await this.taskService.createTask(req.body);

      if (result.isFailure) {
        this.logger.error('ComplementaryTaskRecordController: Failed to create task: %s', result.error);
        return res.status(400).json({ error: result.error });
      }

      const task = result.getValue();
      this.logger.info('ComplementaryTaskRecordController: Created task %s', task.taskRecordId);

      return res.status(201).json({
        message: 'Complementary task created successfully',
        data: task
      });
    } catch (e) {
      this.logger.error('ComplementaryTaskRecordController: Unexpected error creating task: %o', e);
      next(e);
    }
  }

  public async getAllTasks(req: Request, res: Response, next: NextFunction): Promise<Response | void> {
    try {
      this.logger.debug('ComplementaryTaskRecordController: Fetching all tasks');

      // Check for query filters
      const { status, vveId, categoryId } = req.query;

      let result;
      if (status) {
        result = await this.taskService.getTasksByStatus(status as string);
      } else if (vveId) {
        result = await this.taskService.getTasksByVVE(vveId as string);
      } else if (categoryId) {
        result = await this.taskService.getTasksByCategory(categoryId as string);
      } else {
        result = await this.taskService.getAllTasks();
      }

      if (result.isFailure) {
        this.logger.error('ComplementaryTaskRecordController: Error fetching tasks: %s', result.error);
        return res.status(500).json({ error: result.error });
      }

      const tasks = result.getValue();
      this.logger.info('ComplementaryTaskRecordController: Retrieved %d tasks', tasks.length);

      return res.status(200).json({
        count: tasks.length,
        data: tasks
      });
    } catch (e) {
      this.logger.error('ComplementaryTaskRecordController: Unexpected error fetching tasks: %o', e);
      next(e);
    }
  }

  public async getTaskById(req: Request, res: Response, next: NextFunction): Promise<Response | void> {
    try {
      const id = req.params.id;
      if (!id) {
        return res.status(400).json({ error: 'Task ID is required' });
      }

      this.logger.debug('ComplementaryTaskRecordController: Fetching task by ID: %s', id);
      const result = await this.taskService.getTaskById(id);

      if (result.isFailure) {
        this.logger.warn('ComplementaryTaskRecordController: Task not found: %s', id);
        return res.status(404).json({ error: result.error });
      }

      return res.status(200).json(result.getValue());
    } catch (e) {
      this.logger.error('ComplementaryTaskRecordController: Error fetching task by ID: %o', e);
      next(e);
    }
  }

  public async getTasksByVVE(req: Request, res: Response, next: NextFunction): Promise<Response | void> {
    try {
      const vveId = req.params.vveId;
      if (!vveId) {
        return res.status(400).json({ error: 'VVE ID is required' });
      }

      this.logger.debug('ComplementaryTaskRecordController: Fetching tasks for VVE: %s', vveId);
      const result = await this.taskService.getTasksByVVE(vveId);

      if (result.isFailure) {
        this.logger.error('ComplementaryTaskRecordController: Error fetching tasks by VVE: %s', result.error);
        return res.status(500).json({ error: result.error });
      }

      const tasks = result.getValue();
      this.logger.info('ComplementaryTaskRecordController: Found %d tasks for VVE: %s', tasks.length, vveId);

      return res.status(200).json({
        vveId,
        count: tasks.length,
        data: tasks
      });
    } catch (e) {
      this.logger.error('ComplementaryTaskRecordController: Unexpected error fetching tasks by VVE: %o', e);
      next(e);
    }
  }

  public async getTasksByCategory(req: Request, res: Response, next: NextFunction): Promise<Response | void> {
    try {
      const categoryId = req.params.categoryId;
      if (!categoryId) {
        return res.status(400).json({ error: 'Category ID is required' });
      }

      this.logger.debug('ComplementaryTaskRecordController: Fetching tasks for category: %s', categoryId);
      const result = await this.taskService.getTasksByCategory(categoryId);

      if (result.isFailure) {
        this.logger.error('ComplementaryTaskRecordController: Error fetching tasks by category: %s', result.error);
        return res.status(500).json({ error: result.error });
      }

      const tasks = result.getValue();
      this.logger.info('ComplementaryTaskRecordController: Found %d tasks for category: %s', tasks.length, categoryId);

      return res.status(200).json({
        categoryId,
        count: tasks.length,
        data: tasks
      });
    } catch (e) {
      this.logger.error('ComplementaryTaskRecordController: Unexpected error fetching tasks by category: %o', e);
      next(e);
    }
  }

  public async getActiveBlockingTasks(req: Request, res: Response, next: NextFunction): Promise<Response | void> {
    try {
      this.logger.debug('ComplementaryTaskRecordController: Fetching active blocking tasks');

      // Check if filtering by VVE
      const vveId = req.query.vveId as string;

      let result;
      if (vveId) {
        result = await this.taskService.getActiveBlockingTasksByVVE(vveId);
      } else {
        result = await this.taskService.getActiveBlockingTasks();
      }

      if (result.isFailure) {
        this.logger.error('ComplementaryTaskRecordController: Error fetching active blocking tasks: %s', result.error);
        return res.status(500).json({ error: result.error });
      }

      const tasks = result.getValue();
      this.logger.info('ComplementaryTaskRecordController: Found %d active blocking tasks', tasks.length);

      return res.status(200).json({
        count: tasks.length,
        data: tasks
      });
    } catch (e) {
      this.logger.error('ComplementaryTaskRecordController: Unexpected error fetching active blocking tasks: %o', e);
      next(e);
    }
  }

  public async updateTask(req: Request, res: Response, next: NextFunction): Promise<Response | void> {
    try {
      const id = req.params.id;
      if (!id) {
        return res.status(400).json({ error: 'Task ID is required' });
      }

      this.logger.info('ComplementaryTaskRecordController: Updating task %s', id);
      const result = await this.taskService.updateTask(id, req.body);

      if (result.isFailure) {
        this.logger.error('ComplementaryTaskRecordController: Failed to update task: %s', result.error);
        return res.status(400).json({ error: result.error });
      }

      const task = result.getValue();
      this.logger.info('ComplementaryTaskRecordController: Successfully updated task %s', id);

      return res.status(200).json({
        message: 'Task updated successfully',
        data: task
      });
    } catch (e) {
      this.logger.error('ComplementaryTaskRecordController: Unexpected error updating task: %o', e);
      next(e);
    }
  }

  public async updateTaskStatus(req: Request, res: Response, next: NextFunction): Promise<Response | void> {
    try {
      const id = req.params.id;
      if (!id) {
        return res.status(400).json({ error: 'Task ID is required' });
      }

      this.logger.info('ComplementaryTaskRecordController: Updating task %s status to %s', id, req.body.status);
      const result = await this.taskService.updateTaskStatus(id, req.body);

      if (result.isFailure) {
        this.logger.error('ComplementaryTaskRecordController: Failed to update task status: %s', result.error);
        return res.status(400).json({ error: result.error });
      }

      const task = result.getValue();
      this.logger.info('ComplementaryTaskRecordController: Successfully updated task %s status', id);

      return res.status(200).json({
        message: 'Task status updated successfully',
        data: task
      });
    } catch (e) {
      this.logger.error('ComplementaryTaskRecordController: Unexpected error updating task status: %o', e);
      next(e);
    }
  }

  public async cancelTask(req: Request, res: Response, next: NextFunction): Promise<Response | void> {
    try {
      const id = req.params.id;
      if (!id) {
        return res.status(400).json({ error: 'Task ID is required' });
      }

      this.logger.info('ComplementaryTaskRecordController: Cancelling task %s', id);
      const result = await this.taskService.cancelTask(id);

      if (result.isFailure) {
        this.logger.error('ComplementaryTaskRecordController: Failed to cancel task: %s', result.error);
        return res.status(400).json({ error: result.error });
      }

      const task = result.getValue();
      this.logger.info('ComplementaryTaskRecordController: Successfully cancelled task %s', id);

      return res.status(200).json({
        message: 'Task cancelled successfully',
        data: task
      });
    } catch (e) {
      this.logger.error('ComplementaryTaskRecordController: Unexpected error cancelling task: %o', e);
      next(e);
    }
  }

  public async deleteTask(req: Request, res: Response, next: NextFunction): Promise<Response | void> {
    try {
      const id = req.params.id;
      if (!id) {
        return res.status(400).json({ error: 'Task ID is required' });
      }

      this.logger.info('ComplementaryTaskRecordController: Deleting task %s', id);
      const result = await this.taskService.deleteTask(id);

      if (result.isFailure) {
        this.logger.error('ComplementaryTaskRecordController: Failed to delete task: %s', result.error);
        return res.status(400).json({ error: result.error });
      }

      this.logger.info('ComplementaryTaskRecordController: Successfully deleted task %s', id);

      return res.status(200).json({
        message: 'Task deleted successfully'
      });
    } catch (e) {
      this.logger.error('ComplementaryTaskRecordController: Unexpected error deleting task: %o', e);
      next(e);
    }
  }
}

