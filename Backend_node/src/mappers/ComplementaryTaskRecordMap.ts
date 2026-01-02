import type { ComplementaryTaskRecord } from '../domain/ComplementaryTaskRecord/Entities/ComplementaryTaskRecord.js';
import type { IComplementaryTaskRecordDTO } from '../dto/IComplementaryTaskRecordDTO.js';
import { TaskStartTime } from '../domain/ComplementaryTaskRecord/ValueObjects/TaskStartTime.js';
import { TaskEndTime } from '../domain/ComplementaryTaskRecord/ValueObjects/TaskEndTime.js';
import { TaskStatus } from '../domain/ComplementaryTaskRecord/ValueObjects/TaskStatus.js';
import { TaskExecutionMode } from '../domain/ComplementaryTaskRecord/ValueObjects/TaskExecutionMode.js';
import { UniqueEntityID } from '../core/domain/UniqueEntityID.js';

/**
 * Mapper for ComplementaryTaskRecord
 */
export class ComplementaryTaskRecordMap {
  
  /**
   * Map domain entity to DTO
   */
  public static toDTO(taskRecord: ComplementaryTaskRecord): IComplementaryTaskRecordDTO {
    return {
      taskRecordId: taskRecord.taskRecordId,
      taskCategoryId: taskRecord.taskCategoryId,
      vveId: taskRecord.vveId,
      createdBy: taskRecord.createdBy,
      assignedStaff: taskRecord.assignedStaff,
      startTime: taskRecord.startTime.toISOString(),
      endTime: taskRecord.endTime.toISOString(),  // Now required, no optional chaining
      status: taskRecord.status.value,
      executionMode: taskRecord.executionMode.value,
      notes: taskRecord.notes,
      durationMinutes: taskRecord.getDurationMinutes(),
      blocksCargoOperations: taskRecord.blocksCargoOperations(),
      createdAt: taskRecord.createdAt.toISOString(),
      updatedAt: taskRecord.updatedAt.toISOString()
    };
  }

  /**
   * Map persistence to domain entity
   */
  public static async toDomain(raw: any): Promise<ComplementaryTaskRecord | null> {
    if (!raw || !raw.domainId) {
      return null;
    }

    const startTimeResult = TaskStartTime.create(raw.startTime);
    if (startTimeResult.isFailure) {
      console.error('Failed to create TaskStartTime:', startTimeResult.error);
      return null;
    }

    // endTime is now required
    if (!raw.endTime) {
      console.error('Failed to create TaskRecord: endTime is required');
      return null;
    }
    
    const endTimeResult = TaskEndTime.create(raw.endTime);
    if (endTimeResult.isFailure) {
      console.error('Failed to create TaskEndTime:', endTimeResult.error);
      return null;
    }

    const statusResult = TaskStatus.create(raw.status);
    if (statusResult.isFailure) {
      console.error('Failed to create TaskStatus:', statusResult.error);
      return null;
    }

    const executionModeResult = TaskExecutionMode.create(raw.executionMode);
    if (executionModeResult.isFailure) {
      console.error('Failed to create TaskExecutionMode:', executionModeResult.error);
      return null;
    }

    const taskRecordResult = (await import('../domain/ComplementaryTaskRecord/Entities/ComplementaryTaskRecord.js')).ComplementaryTaskRecord.create(
      {
        taskCategoryId: raw.taskCategoryId,
        vveId: raw.vveId,
        createdBy: raw.createdBy,
        assignedStaff: raw.assignedStaff || [],
        startTime: startTimeResult.getValue(),
        endTime: endTimeResult.getValue(),  // Now required, not optional
        status: statusResult.getValue(),
        executionMode: executionModeResult.getValue(),
        notes: raw.notes,
        createdAt: raw.createdAt ? new Date(raw.createdAt) : new Date(),
        updatedAt: raw.updatedAt ? new Date(raw.updatedAt) : new Date()
      },
      new UniqueEntityID(raw.domainId)
    );

    if (taskRecordResult.isFailure) {
      console.error('Failed to create ComplementaryTaskRecord:', taskRecordResult.error);
      return null;
    }

    return taskRecordResult.getValue();
  }

  /**
   * Map domain entity to persistence
   */
  public static toPersistence(taskRecord: ComplementaryTaskRecord): any {
    console.log('[ComplementaryTaskRecordMap] toPersistence - taskRecord.endTime:', taskRecord.endTime);
    console.log('[ComplementaryTaskRecordMap] toPersistence - taskRecord.endTime type:', typeof taskRecord.endTime);
    
    const persistence = {
      domainId: taskRecord.taskRecordId,
      taskCategoryId: taskRecord.taskCategoryId,
      vveId: taskRecord.vveId,
      createdBy: taskRecord.createdBy,
      assignedStaff: taskRecord.assignedStaff,
      startTime: taskRecord.startTime.toISOString(),
      endTime: taskRecord.endTime.toISOString(),  // Now required, no optional chaining
      status: taskRecord.status.value,
      executionMode: taskRecord.executionMode.value,
      notes: taskRecord.notes,
      createdAt: taskRecord.createdAt,
      updatedAt: taskRecord.updatedAt
    };
    
    console.log('[ComplementaryTaskRecordMap] toPersistence - persistence.endTime:', persistence.endTime);
    return persistence;
  }
}

