import { ValueObject } from '../../../core/domain/ValueObject.js';
import { Result } from '../../../core/logic/Result.js';
import { Guard } from '../../../core/logic/Guard.js';

interface TaskStartTimeProps {
  value: Date;
}

/**
 * Value Object for Task Start Time
 */
export class TaskStartTime extends ValueObject<TaskStartTimeProps> {
  get value(): Date {
    return this.props.value;
  }

  private constructor(props: TaskStartTimeProps) {
    super(props);
  }

  public static create(value: Date | string): Result<TaskStartTime> {
    const guardResult = Guard.againstNullOrUndefined(value, 'value');
    if (!guardResult.succeeded) {
      return Result.fail<TaskStartTime>(guardResult.message);
    }

    let date: Date;
    if (typeof value === 'string') {
      date = new Date(value);
    } else {
      date = value;
    }

    if (isNaN(date.getTime())) {
      return Result.fail<TaskStartTime>('Invalid date for TaskStartTime');
    }

    // Reject dates that are not in the future
    if (date.getTime() <= Date.now()) {
      return Result.fail<TaskStartTime>('TaskStartTime must be in the future');
    }

    return Result.ok<TaskStartTime>(new TaskStartTime({ value: date }));
  }

  public toISOString(): string {
    return this.value.toISOString();
  }

  public isBefore(other: TaskStartTime | TaskEndTime): boolean {
    return this.value.getTime() < other.value.getTime();
  }

  public isAfter(other: TaskStartTime | TaskEndTime): boolean {
    return this.value.getTime() > other.value.getTime();
  }
}

// Forward declaration for TypeScript
import type { TaskEndTime } from './TaskEndTime.js';
