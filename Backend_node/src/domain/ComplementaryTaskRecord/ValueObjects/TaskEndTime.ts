import { ValueObject } from '../../../core/domain/ValueObject.js';
import { Result } from '../../../core/logic/Result.js';
import { Guard } from '../../../core/logic/Guard.js';

interface TaskEndTimeProps {
  value: Date;
}

/**
 * Value Object for Task End Time
 */
export class TaskEndTime extends ValueObject<TaskEndTimeProps> {
  get value(): Date {
    return this.props.value;
  }

  private constructor(props: TaskEndTimeProps) {
    super(props);
  }

  public static create(value: Date | string): Result<TaskEndTime> {
    const guardResult = Guard.againstNullOrUndefined(value, 'value');
    if (!guardResult.succeeded) {
      return Result.fail<TaskEndTime>(guardResult.message);
    }

    let date: Date;
    if (typeof value === 'string') {
      date = new Date(value);
    } else {
      date = value;
    }

    if (isNaN(date.getTime())) {
      return Result.fail<TaskEndTime>('Invalid date for TaskEndTime');
    }

    // Reject dates that are not in the future
    if (date.getTime() <= Date.now()) {
      return Result.fail<TaskEndTime>('TaskEndTime must be in the future');
    }

    return Result.ok<TaskEndTime>(new TaskEndTime({ value: date }));
  }

  public toISOString(): string {
    return this.value.toISOString();
  }

  public isBefore(other: TaskEndTime): boolean {
    return this.value.getTime() < other.value.getTime();
  }

  public isAfter(other: TaskEndTime | TaskStartTime): boolean {
    return this.value.getTime() > other.value.getTime();
  }
}

// Forward declaration for TypeScript
import type { TaskStartTime } from './TaskStartTime.js';
