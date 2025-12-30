import { ValueObject } from '../../../core/domain/ValueObject.js';
import { Result } from '../../../core/logic/Result.js';
import { Guard } from '../../../core/logic/Guard.js';

/**
 * Task Status enum
 * - Scheduled: Task is planned but not started
 * - InProgress: Task is currently being executed
 * - Completed: Task has been completed successfully
 * - Cancelled: Task was cancelled before completion
 * - Suspended: Task was temporarily suspended (e.g., waiting for cargo operations to pause)
 */
export enum TaskStatusEnum {
  Scheduled = 'Scheduled',
  InProgress = 'InProgress',
  Completed = 'Completed',
  Cancelled = 'Cancelled',
  Suspended = 'Suspended'
}

interface TaskStatusProps {
  value: TaskStatusEnum;
}

/**
 * Value Object for Task Status
 */
export class TaskStatus extends ValueObject<TaskStatusProps> {
  get value(): TaskStatusEnum {
    return this.props.value;
  }

  private constructor(props: TaskStatusProps) {
    super(props);
  }

  public static create(value: string | TaskStatusEnum): Result<TaskStatus> {
    const guardResult = Guard.againstNullOrUndefined(value, 'value');
    if (!guardResult.succeeded) {
      return Result.fail<TaskStatus>(guardResult.message);
    }

    const statusValue = typeof value === 'string' ? value.trim() : value;

    // Validate against enum
    if (!Object.values(TaskStatusEnum).includes(statusValue as TaskStatusEnum)) {
      return Result.fail<TaskStatus>(`Invalid TaskStatus: ${statusValue}. Must be one of: ${Object.values(TaskStatusEnum).join(', ')}`);
    }

    return Result.ok<TaskStatus>(new TaskStatus({ value: statusValue as TaskStatusEnum }));
  }

  public isScheduled(): boolean {
    return this.value === TaskStatusEnum.Scheduled;
  }

  public isInProgress(): boolean {
    return this.value === TaskStatusEnum.InProgress;
  }

  public isCompleted(): boolean {
    return this.value === TaskStatusEnum.Completed;
  }

  public isCancelled(): boolean {
    return this.value === TaskStatusEnum.Cancelled;
  }

  public isSuspended(): boolean {
    return this.value === TaskStatusEnum.Suspended;
  }

  public canTransitionTo(newStatus: TaskStatus): boolean {
    const current = this.value;
    const next = newStatus.value;

    // Define valid transitions
    const validTransitions: Record<TaskStatusEnum, TaskStatusEnum[]> = {
      [TaskStatusEnum.Scheduled]: [TaskStatusEnum.InProgress, TaskStatusEnum.Cancelled],
      [TaskStatusEnum.InProgress]: [TaskStatusEnum.Completed, TaskStatusEnum.Cancelled, TaskStatusEnum.Suspended],
      [TaskStatusEnum.Suspended]: [TaskStatusEnum.InProgress, TaskStatusEnum.Cancelled],
      [TaskStatusEnum.Completed]: [], // Terminal state
      [TaskStatusEnum.Cancelled]: []  // Terminal state
    };

    return validTransitions[current]?.includes(next) || false;
  }

  public override toString(): string {
    return this.value;
  }
}

