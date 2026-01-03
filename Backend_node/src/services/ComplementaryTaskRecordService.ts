import { Service, Inject } from 'typedi';
import type IComplementaryTaskRecordService from './IServices/IComplementaryTaskRecordService.js';
import type IComplementaryTaskRecordRepo from './IRepos/IComplementaryTaskRecordRepo.js';
import { ComplementaryTaskRecordMap } from '../mappers/ComplementaryTaskRecordMap.js';
import type { IComplementaryTaskRecordDTO, ICreateComplementaryTaskRecordDTO, IUpdateComplementaryTaskRecordDTO, IUpdateTaskStatusDTO } from '../dto/IComplementaryTaskRecordDTO.js';
import { Result } from '../core/logic/Result.js';
import { ComplementaryTaskRecord } from '../domain/ComplementaryTaskRecord/Entities/ComplementaryTaskRecord.js';
import { TaskStartTime } from '../domain/ComplementaryTaskRecord/ValueObjects/TaskStartTime.js';
import { TaskEndTime } from '../domain/ComplementaryTaskRecord/ValueObjects/TaskEndTime.js';
import { TaskStatus } from '../domain/ComplementaryTaskRecord/ValueObjects/TaskStatus.js';
import { TaskExecutionMode } from '../domain/ComplementaryTaskRecord/ValueObjects/TaskExecutionMode.js';

@Service()
export default class ComplementaryTaskRecordService implements IComplementaryTaskRecordService {
  constructor(
    @Inject('ComplementaryTaskRecordRepo') private taskRepo: IComplementaryTaskRecordRepo,
    @Inject('logger') private logger: any
  ) {}

  public async createTask(dto: ICreateComplementaryTaskRecordDTO): Promise<Result<IComplementaryTaskRecordDTO>> {
    try {
      this.logger.silly('ComplementaryTaskRecordService: Creating new task');
      this.logger.debug('ComplementaryTaskRecordService: DTO received: %o', dto);

      // Validate required fields
      if (!dto.taskCategoryId || dto.taskCategoryId.trim().length === 0) {
        return Result.fail<IComplementaryTaskRecordDTO>('Task Category ID is required');
      }

      if (!dto.vveId || dto.vveId.trim().length === 0) {
        return Result.fail<IComplementaryTaskRecordDTO>('VVE ID is required');
      }

      if (!dto.createdBy || dto.createdBy.trim().length === 0) {
        return Result.fail<IComplementaryTaskRecordDTO>('CreatedBy (user ID) is required');
      }

      if (!dto.assignedStaff || !Array.isArray(dto.assignedStaff) || dto.assignedStaff.length === 0) {
        return Result.fail<IComplementaryTaskRecordDTO>('At least one staff member must be assigned');
      }

      if (!dto.startTime) {
        return Result.fail<IComplementaryTaskRecordDTO>('Start time is required');
      }

      if (!dto.endTime) {
        return Result.fail<IComplementaryTaskRecordDTO>('End time is required');
      }

      if (!dto.executionMode || !['Parallel', 'Blocking'].includes(dto.executionMode)) {
        return Result.fail<IComplementaryTaskRecordDTO>('Execution mode must be either Parallel or Blocking');
      }

      // Create value objects
      const startTimeResult = TaskStartTime.create(dto.startTime);
      if (startTimeResult.isFailure) {
        return Result.fail<IComplementaryTaskRecordDTO>(startTimeResult.error);
      }

      const endTimeResult = TaskEndTime.create(dto.endTime);
      if (endTimeResult.isFailure) {
        return Result.fail<IComplementaryTaskRecordDTO>(endTimeResult.error);
      }

      const executionModeResult = TaskExecutionMode.create(dto.executionMode);
      if (executionModeResult.isFailure) {
        return Result.fail<IComplementaryTaskRecordDTO>(executionModeResult.error);
      }

      // Create domain entity
      const taskRecordResult = ComplementaryTaskRecord.create({
        taskCategoryId: dto.taskCategoryId,
        vveId: dto.vveId,
        createdBy: dto.createdBy,
        assignedStaff: dto.assignedStaff,
        startTime: startTimeResult.getValue(),
        endTime: endTimeResult.getValue(),
        executionMode: executionModeResult.getValue(),
        notes: dto.notes
      });

      if (taskRecordResult.isFailure) {
        return Result.fail<IComplementaryTaskRecordDTO>(taskRecordResult.error);
      }

      const taskRecord = taskRecordResult.getValue();
      this.logger.debug('ComplementaryTaskRecordService: Task record created with endTime: %s', taskRecord.endTime?.toISOString());

      // Save to repository
      const savedTaskRecord = await this.taskRepo.save(taskRecord);

      // Map to DTO
      const taskDto = ComplementaryTaskRecordMap.toDTO(savedTaskRecord);

      this.logger.info('ComplementaryTaskRecordService: Created task %s', savedTaskRecord.taskRecordId);
      return Result.ok<IComplementaryTaskRecordDTO>(taskDto);
    } catch (err: any) {
      this.logger.error('ComplementaryTaskRecordService.createTask error: %o', err);
      return Result.fail<IComplementaryTaskRecordDTO>(err.message || 'Error creating task');
    }
  }

  public async getTaskById(id: string): Promise<Result<IComplementaryTaskRecordDTO>> {
    try {
      if (!id || id.trim().length === 0) {
        return Result.fail<IComplementaryTaskRecordDTO>('Task ID is required');
      }

      const taskRecord = await this.taskRepo.findById(id);
      if (!taskRecord) {
        return Result.fail<IComplementaryTaskRecordDTO>(`Task not found with id=${id}`);
      }

      const dto = ComplementaryTaskRecordMap.toDTO(taskRecord);
      return Result.ok<IComplementaryTaskRecordDTO>(dto);
    } catch (err: any) {
      this.logger.error('ComplementaryTaskRecordService.getTaskById error: %o', err);
      return Result.fail<IComplementaryTaskRecordDTO>(err.message || 'Error fetching task');
    }
  }

  public async getAllTasks(): Promise<Result<IComplementaryTaskRecordDTO[]>> {
    try {
      const taskRecords = await this.taskRepo.findAll();
      const dtos = taskRecords.map(task => ComplementaryTaskRecordMap.toDTO(task));
      return Result.ok<IComplementaryTaskRecordDTO[]>(dtos);
    } catch (err: any) {
      this.logger.error('ComplementaryTaskRecordService.getAllTasks error: %o', err);
      return Result.fail<IComplementaryTaskRecordDTO[]>(err.message || 'Error fetching tasks');
    }
  }

  public async getTasksByVVE(vveId: string): Promise<Result<IComplementaryTaskRecordDTO[]>> {
    try {
      if (!vveId || vveId.trim().length === 0) {
        return Result.fail<IComplementaryTaskRecordDTO[]>('VVE ID is required');
      }

      const taskRecords = await this.taskRepo.findByVVE(vveId);
      const dtos = taskRecords.map(task => ComplementaryTaskRecordMap.toDTO(task));
      return Result.ok<IComplementaryTaskRecordDTO[]>(dtos);
    } catch (err: any) {
      this.logger.error('ComplementaryTaskRecordService.getTasksByVVE error: %o', err);
      return Result.fail<IComplementaryTaskRecordDTO[]>(err.message || 'Error fetching tasks by VVE');
    }
  }

  public async getTasksByCategory(taskCategoryId: string): Promise<Result<IComplementaryTaskRecordDTO[]>> {
    try {
      if (!taskCategoryId || taskCategoryId.trim().length === 0) {
        return Result.fail<IComplementaryTaskRecordDTO[]>('Task Category ID is required');
      }

      const taskRecords = await this.taskRepo.findByCategory(taskCategoryId);
      const dtos = taskRecords.map(task => ComplementaryTaskRecordMap.toDTO(task));
      return Result.ok<IComplementaryTaskRecordDTO[]>(dtos);
    } catch (err: any) {
      this.logger.error('ComplementaryTaskRecordService.getTasksByCategory error: %o', err);
      return Result.fail<IComplementaryTaskRecordDTO[]>(err.message || 'Error fetching tasks by category');
    }
  }

  public async getTasksByStatus(status: string): Promise<Result<IComplementaryTaskRecordDTO[]>> {
    try {
      if (!status || status.trim().length === 0) {
        return Result.fail<IComplementaryTaskRecordDTO[]>('Status is required');
      }

      // Validate status
      const validStatuses = ['Scheduled', 'InProgress', 'Completed', 'Cancelled', 'Suspended'];
      if (!validStatuses.includes(status)) {
        return Result.fail<IComplementaryTaskRecordDTO[]>(`Invalid status. Must be one of: ${validStatuses.join(', ')}`);
      }

      const taskRecords = await this.taskRepo.findByStatus(status);
      const dtos = taskRecords.map(task => ComplementaryTaskRecordMap.toDTO(task));
      return Result.ok<IComplementaryTaskRecordDTO[]>(dtos);
    } catch (err: any) {
      this.logger.error('ComplementaryTaskRecordService.getTasksByStatus error: %o', err);
      return Result.fail<IComplementaryTaskRecordDTO[]>(err.message || 'Error fetching tasks by status');
    }
  }

  public async getActiveBlockingTasks(): Promise<Result<IComplementaryTaskRecordDTO[]>> {
    try {
      const taskRecords = await this.taskRepo.findActiveBlockingTasks();
      const dtos = taskRecords.map(task => ComplementaryTaskRecordMap.toDTO(task));
      this.logger.info('ComplementaryTaskRecordService: Found %d active blocking tasks', dtos.length);
      return Result.ok<IComplementaryTaskRecordDTO[]>(dtos);
    } catch (err: any) {
      this.logger.error('ComplementaryTaskRecordService.getActiveBlockingTasks error: %o', err);
      return Result.fail<IComplementaryTaskRecordDTO[]>(err.message || 'Error fetching active blocking tasks');
    }
  }

  public async getActiveBlockingTasksByVVE(vveId: string): Promise<Result<IComplementaryTaskRecordDTO[]>> {
    try {
      if (!vveId || vveId.trim().length === 0) {
        return Result.fail<IComplementaryTaskRecordDTO[]>('VVE ID is required');
      }

      const taskRecords = await this.taskRepo.findActiveBlockingTasksByVVE(vveId);
      const dtos = taskRecords.map(task => ComplementaryTaskRecordMap.toDTO(task));
      this.logger.info('ComplementaryTaskRecordService: Found %d active blocking tasks for VVE %s', dtos.length, vveId);
      return Result.ok<IComplementaryTaskRecordDTO[]>(dtos);
    } catch (err: any) {
      this.logger.error('ComplementaryTaskRecordService.getActiveBlockingTasksByVVE error: %o', err);
      return Result.fail<IComplementaryTaskRecordDTO[]>(err.message || 'Error fetching active blocking tasks by VVE');
    }
  }

  public async updateTask(id: string, dto: IUpdateComplementaryTaskRecordDTO): Promise<Result<IComplementaryTaskRecordDTO>> {
    try {
      if (!id || id.trim().length === 0) {
        return Result.fail<IComplementaryTaskRecordDTO>('Task ID is required');
      }

      this.logger.debug('ComplementaryTaskRecordService.updateTask: Updating task %s with DTO: %o', id, dto);

      const taskRecord = await this.taskRepo.findById(id);
      if (!taskRecord) {
        return Result.fail<IComplementaryTaskRecordDTO>(`Task not found with id=${id}`);
      }

      // Update assigned staff if provided
      if (dto.assignedStaff && Array.isArray(dto.assignedStaff) && dto.assignedStaff.length > 0) {
        const updateResult = taskRecord.updateAssignedStaff(dto.assignedStaff);
        if (updateResult.isFailure) {
          return Result.fail<IComplementaryTaskRecordDTO>(updateResult.error);
        }
      }

      // Update start time if provided
      if (dto.startTime) {
        const startTimeResult = TaskStartTime.create(dto.startTime);
        if (startTimeResult.isFailure) {
          return Result.fail<IComplementaryTaskRecordDTO>(startTimeResult.error);
        }
        const updateResult = taskRecord.updateStartTime(startTimeResult.getValue());
        if (updateResult.isFailure) {
          return Result.fail<IComplementaryTaskRecordDTO>(updateResult.error);
        }
      }

      // Update end time if provided
      if (dto.endTime) {
        const endTimeResult = TaskEndTime.create(dto.endTime);
        if (endTimeResult.isFailure) {
          return Result.fail<IComplementaryTaskRecordDTO>(endTimeResult.error);
        }
        const updateResult = taskRecord.updateEndTime(endTimeResult.getValue());
        if (updateResult.isFailure) {
          return Result.fail<IComplementaryTaskRecordDTO>(updateResult.error);
        }
      }

      // Update notes if provided
      if (dto.notes !== undefined) {
        const updateResult = taskRecord.updateNotes(dto.notes);
        if (updateResult.isFailure) {
          return Result.fail<IComplementaryTaskRecordDTO>(updateResult.error);
        }
      }

      // Save updated entity
      const savedTaskRecord = await this.taskRepo.save(taskRecord);
      const taskDto = ComplementaryTaskRecordMap.toDTO(savedTaskRecord);

      this.logger.info('ComplementaryTaskRecordService: Updated task %s', id);
      return Result.ok<IComplementaryTaskRecordDTO>(taskDto);
    } catch (err: any) {
      this.logger.error('ComplementaryTaskRecordService.updateTask error: %o', err);
      return Result.fail<IComplementaryTaskRecordDTO>(err.message || 'Error updating task');
    }
  }

  public async updateTaskStatus(id: string, dto: IUpdateTaskStatusDTO): Promise<Result<IComplementaryTaskRecordDTO>> {
    try {
      if (!id || id.trim().length === 0) {
        return Result.fail<IComplementaryTaskRecordDTO>('Task ID is required');
      }

      if (!dto.status) {
        return Result.fail<IComplementaryTaskRecordDTO>('Status is required');
      }

      const taskRecord = await this.taskRepo.findById(id);
      if (!taskRecord) {
        return Result.fail<IComplementaryTaskRecordDTO>(`Task not found with id=${id}`);
      }

      // Create new status value object
      const newStatusResult = TaskStatus.create(dto.status);
      if (newStatusResult.isFailure) {
        return Result.fail<IComplementaryTaskRecordDTO>(newStatusResult.error);
      }

      const newStatus = newStatusResult.getValue();

      // Handle different status transitions
      if (dto.status === 'InProgress') {
        const startResult = taskRecord.start();
        if (startResult.isFailure) {
          return Result.fail<IComplementaryTaskRecordDTO>(startResult.error);
        }
      } else if (dto.status === 'Completed') {
        // Completed status requires end time
        if (!dto.endTime) {
          return Result.fail<IComplementaryTaskRecordDTO>('End time is required when completing a task');
        }

        const endTimeResult = TaskEndTime.create(dto.endTime);
        if (endTimeResult.isFailure) {
          return Result.fail<IComplementaryTaskRecordDTO>(endTimeResult.error);
        }

        const completeResult = taskRecord.complete(endTimeResult.getValue());
        if (completeResult.isFailure) {
          return Result.fail<IComplementaryTaskRecordDTO>(completeResult.error);
        }
      } else if (dto.status === 'Cancelled') {
        const cancelResult = taskRecord.cancel();
        if (cancelResult.isFailure) {
          return Result.fail<IComplementaryTaskRecordDTO>(cancelResult.error);
        }
      } else {
        // Generic status update for any other case
        const updateResult = taskRecord.updateStatus(newStatus);
        if (updateResult.isFailure) {
          return Result.fail<IComplementaryTaskRecordDTO>(updateResult.error);
        }
      }

      // Save updated entity
      const savedTaskRecord = await this.taskRepo.save(taskRecord);
      const taskDto = ComplementaryTaskRecordMap.toDTO(savedTaskRecord);

      this.logger.info('ComplementaryTaskRecordService: Updated task %s status to %s', id, dto.status);
      return Result.ok<IComplementaryTaskRecordDTO>(taskDto);
    } catch (err: any) {
      this.logger.error('ComplementaryTaskRecordService.updateTaskStatus error: %o', err);
      return Result.fail<IComplementaryTaskRecordDTO>(err.message || 'Error updating task status');
    }
  }

  /**
   * Cancel a task - convenience method
   */
  public async cancelTask(id: string): Promise<Result<IComplementaryTaskRecordDTO>> {
    this.logger.info('ComplementaryTaskRecordService: Cancelling task %s', id);
    return this.updateTaskStatus(id, { status: 'Cancelled' });
  }

  public async deleteTask(id: string): Promise<Result<void>> {
    try {
      if (!id || id.trim().length === 0) {
        return Result.fail<void>('Task ID is required');
      }

      const exists = await this.taskRepo.exists(id);
      if (!exists) {
        return Result.fail<void>(`Task not found with id=${id}`);
      }

      const deleted = await this.taskRepo.delete(id);
      if (!deleted) {
        return Result.fail<void>('Failed to delete task');
      }

      this.logger.info('ComplementaryTaskRecordService: Deleted task %s', id);
      return Result.ok<void>();
    } catch (err: any) {
      this.logger.error('ComplementaryTaskRecordService.deleteTask error: %o', err);
      return Result.fail<void>(err.message || 'Error deleting task');
    }
  }
}

