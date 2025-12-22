import {ValueObject} from "../../../core/domain/ValueObject.js";
import {Result} from "../../../core/logic/Result.js";
import {Guard} from "../../../core/logic/Guard.js";

/**
 * Properties required to create an IncidentTypeName value object.
 */
interface IncidentTypeNameProps {
    value: string;
}

/**
 * Value Object representing the name of an Incident Type.
 * Validation rules applied on creation:
 * - non-empty (after trim)
 * - maximum length enforced (MAX_LENGTH)
 */
const MAX_LENGTH = 100; // adjust as needed

/**
 * IncidentTypeName Value Object class.
 */
export class IncidentTypeName extends ValueObject<IncidentTypeNameProps> {

    /**
     * Gets the name value.
     */
    get value(): string {
        return this.props.value;
    }

    /**
     * Private constructor to enforce creation via the static create method.
     * @param props - Properties for the IncidentTypeName.
     * @private
     */
    private constructor(props: IncidentTypeNameProps) {
        super(props);
    }

    /**
     * Creates a new IncidentTypeName value object.
     * Returns a Result containing the value object or an error message.
     */
    public static create(value: string): Result<IncidentTypeName> {
        const guardResult = Guard.againstNullOrUndefined(value, 'IncidentTypeName');
        if (!guardResult.succeeded) {
            return Result.fail<IncidentTypeName>(guardResult.message);
        }

        const trimmed = value.trim();
        if (trimmed.length === 0) {
            return Result.fail<IncidentTypeName>('IncidentTypeName cannot be empty');
        }

        if (trimmed.length > MAX_LENGTH) {
            return Result.fail<IncidentTypeName>(`IncidentTypeName must not exceed ${MAX_LENGTH} characters`);
        }

        return Result.ok<IncidentTypeName>(new IncidentTypeName({value: trimmed}));
    }
}