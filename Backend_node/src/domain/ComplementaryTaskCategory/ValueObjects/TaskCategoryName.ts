import {ValueObject} from "../../../core/domain/ValueObject.js";
import {Result} from "../../../core/logic/Result.js";
import {Guard} from "../../../core/logic/Guard.js";

/**
 * Properties required to create an TaskCategoryName value object.
 */
interface NameProps {
    value: string;
}

/**
 * Value Object representing the name of a Complementary Task.
 * Validation rules applied on creation:
 * - non-empty (after trim)
 * - maximum length enforced (MAX_LENGTH)
 */
const MAX_LENGTH = 100; // adjust as needed

/**
 * TaskCategoryName Value Object class.
 */
export class TaskCategoryName extends ValueObject<NameProps> {

    /**
     * Gets the name value.
     */
    get value(): string {
        return this.props.value;
    }

    /**
     * Private constructor to enforce creation via the static create method.
     * @param props - Properties for the TaskCategoryName.
     * @private
     */
    private constructor(props: NameProps) {
        super(props);
    }

    /**
     * Creates a new TaskCategoryName value object.
     * Returns a Result containing the value object or an error message.
     */
    public static create(value: string): Result<TaskCategoryName> {
        const guardResult = Guard.againstNullOrUndefined(value, 'TaskCategoryName');
        if (!guardResult.succeeded) {
            return Result.fail<TaskCategoryName>(guardResult.message);
        }

        const trimmed = value.trim();
        if (trimmed.length === 0) {
            return Result.fail<TaskCategoryName>('TaskCategoryName cannot be empty');
        }

        if (trimmed.length > MAX_LENGTH) {
            return Result.fail<TaskCategoryName>(`TaskCategoryName must not exceed ${MAX_LENGTH} characters`);
        }

        return Result.ok<TaskCategoryName>(new TaskCategoryName({value: trimmed}));
    }
}