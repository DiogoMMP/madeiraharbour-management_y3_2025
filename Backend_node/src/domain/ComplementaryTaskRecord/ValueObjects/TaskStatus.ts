import { ValueObject } from '../../../core/domain/ValueObject.js';
import { Result } from '../../../core/logic/Result.js';
import { Guard } from '../../../core/logic/Guard.js';

/**
 * Task Status enum
 * - InProgress: Task is in progress (draft or being executed)
 * - Completed: Task has been completed successfully (submitted)
 * - Cancelled: Task was cancelled
 */
export enum TaskStatusEnum {
  InProgress = 'InProgress',
  Completed = 'Completed',
  Cancelled = 'Cancelled'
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

  public isInProgress(): boolean {
    return this.value === TaskStatusEnum.InProgress;
  }

  public isCompleted(): boolean {
    return this.value === TaskStatusEnum.Completed;
  }

  public isCancelled(): boolean {
    return this.value === TaskStatusEnum.Cancelled;
  }

  public canTransitionTo(newStatus: TaskStatus): boolean {
    const current = this.value;
    const next = newStatus.value;

    // Define valid transitions
    const validTransitions: Record<TaskStatusEnum, TaskStatusEnum[]> = {
      [TaskStatusEnum.InProgress]: [TaskStatusEnum.Completed, TaskStatusEnum.Cancelled],
      [TaskStatusEnum.Completed]: [TaskStatusEnum.Cancelled], // Can be cancelled after completion
      [TaskStatusEnum.Cancelled]: []  // Terminal state
    };

    return validTransitions[current]?.includes(next) || false;
  }

  public override toString(): string {
    return this.value;
  }
}

