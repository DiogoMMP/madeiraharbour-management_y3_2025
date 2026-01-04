import { ValueObject } from '../../../core/domain/ValueObject.js';
import { Result } from '../../../core/logic/Result.js';
import { Guard } from '../../../core/logic/Guard.js';

/**
 * Task Execution Mode enum
 * - Parallel: Task runs in parallel with cargo operations
 * - Blocking: Task suspends cargo operations until completed
 */
export enum TaskExecutionModeEnum {
  Parallel = 'Parallel',
  Blocking = 'Blocking'
    
}

interface TaskExecutionModeProps {
  value: TaskExecutionModeEnum;
}

/**
 * Value Object for Task Execution Mode
 * Determines if task runs in parallel or blocks cargo operations
 */
export class TaskExecutionMode extends ValueObject<TaskExecutionModeProps> {
  get value(): TaskExecutionModeEnum {
    return this.props.value;
  }

  private constructor(props: TaskExecutionModeProps) {
    super(props);
  }

  public static create(value: string | TaskExecutionModeEnum): Result<TaskExecutionMode> {
    const guardResult = Guard.againstNullOrUndefined(value, 'value');
    if (!guardResult.succeeded) {
      return Result.fail<TaskExecutionMode>(guardResult.message);
    }

    const modeValue = typeof value === 'string' ? value.trim() : value;

    // Validate against enum
    if (!Object.values(TaskExecutionModeEnum).includes(modeValue as TaskExecutionModeEnum)) {
      return Result.fail<TaskExecutionMode>(`Invalid TaskExecutionMode: ${modeValue}. Must be one of: ${Object.values(TaskExecutionModeEnum).join(', ')}`);
    }

    return Result.ok<TaskExecutionMode>(new TaskExecutionMode({ value: modeValue as TaskExecutionModeEnum }));
  }

  public isParallel(): boolean {
    return this.value === TaskExecutionModeEnum.Parallel;
  }

  public isBlocking(): boolean {
    return this.value === TaskExecutionModeEnum.Blocking;
  }

  public override toString(): string {
    return this.value;
  }
}

