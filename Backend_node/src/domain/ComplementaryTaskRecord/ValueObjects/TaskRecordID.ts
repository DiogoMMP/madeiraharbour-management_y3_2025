import { ValueObject } from '../../../core/domain/ValueObject.js';
import { Result } from '../../../core/logic/Result.js';
import { Guard } from '../../../core/logic/Guard.js';

interface TaskRecordIDProps {
  value: string;
}

/**
 * Value Object for Task Record ID
 * Format: TR-YYYY-NNNNN (e.g., TR-2025-00001)
 */
export class TaskRecordID extends ValueObject<TaskRecordIDProps> {
  get value(): string {
    return this.props.value;
  }

  private constructor(props: TaskRecordIDProps) {
    super(props);
  }

  public static create(value: string): Result<TaskRecordID> {
    const guardResult = Guard.againstNullOrUndefined(value, 'value');
    if (!guardResult.succeeded) {
      return Result.fail<TaskRecordID>(guardResult.message);
    }

    const trimmed = value.trim();
    if (trimmed.length === 0) {
      return Result.fail<TaskRecordID>('TaskRecordID cannot be empty');
    }

    // Validate format: TR-YYYY-NNNNN
    const regex = /^TR-\d{4}-\d{5}$/;
    if (!regex.test(trimmed)) {
      return Result.fail<TaskRecordID>('TaskRecordID must be in format TR-YYYY-NNNNN');
    }

    return Result.ok<TaskRecordID>(new TaskRecordID({ value: trimmed }));
  }

  public override toString(): string {
    return this.value;
  }
}

