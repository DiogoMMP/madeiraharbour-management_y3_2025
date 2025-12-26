import {ValueObject} from "../../../core/domain/ValueObject.js";
import { Result } from "../../../core/logic/Result.js";
import { Guard } from "../../../core/logic/Guard.js";

interface TaskDurationProps {
    value: number;
    unit: 'minutes' | 'hours' | 'days';
}

export class TaskDuration extends ValueObject<TaskDurationProps> {

    get value(): number {
        return this.props.value;
    }

    get unit(): 'minutes' | 'hours' | 'days' {
        return this.props.unit;
    }

    private constructor(props: TaskDurationProps) {
        super(props);
    }

    public static create(value: number, unit: 'minutes' | 'hours' | 'days'): Result<TaskDuration> {
        const nullValueCheck = Guard.againstNullOrUndefined(value, 'TaskDuration.value');
        if (!nullValueCheck.succeeded) {
            return Result.fail<TaskDuration>(nullValueCheck.message);
        }

        const nullUnitCheck = Guard.againstNullOrUndefined(unit, 'TaskDuration.unit');
        if (!nullUnitCheck.succeeded) {
            return Result.fail<TaskDuration>(nullUnitCheck.message);
        }

        const unitAllowed = Guard.isOneOf(unit, ['minutes', 'hours', 'days'], 'TaskDuration.unit');
        if (!unitAllowed.succeeded) {
            return Result.fail<TaskDuration>(unitAllowed.message);
        }

        if (Number.isNaN(value)) {
            return Result.fail<TaskDuration>('TaskDuration value must be a number');
        }

        if (!Number.isInteger(value) || value <= 0) {
            return Result.fail<TaskDuration>('TaskDuration value must be a positive integer');
        }

        // Bounds to avoid absurd values
        if (unit === 'minutes') {
            const rangeCheck = Guard.inRange(value, 1, 10080, 'TaskDuration.value'); // up to 7 days in minutes
            if (!rangeCheck.succeeded) return Result.fail<TaskDuration>('TaskDuration minutes must be between 1 and 10080');
        } else if (unit === 'hours') {
            const rangeCheck = Guard.inRange(value, 1, 168, 'TaskDuration.value'); // up to 7 days in hours
            if (!rangeCheck.succeeded) return Result.fail<TaskDuration>('TaskDuration hours must be between 1 and 168');
        } else {
            const rangeCheck = Guard.inRange(value, 1, 365, 'TaskDuration.value'); // up to 1 year in days
            if (!rangeCheck.succeeded) return Result.fail<TaskDuration>('TaskDuration days must be between 1 and 365');
        }

        return Result.ok<TaskDuration>(new TaskDuration({ value, unit }));
    }
}