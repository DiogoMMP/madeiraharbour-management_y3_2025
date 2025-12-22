import {Result} from "../../../core/logic/Result.js";
import {Guard} from "../../../core/logic/Guard.js";
import {ValueObject} from "../../../core/domain/ValueObject.js";

/**
 * Types of severity levels for incidents.
 */
export type SeverityLevelType = "Minor" | "Major" | "Critical";

/**
 * Properties required to create a SeverityLevel value object.
 */
interface SeverityLevelProps {
    value: SeverityLevelType;
}

/**
 * Value Object representing the severity level of an incident.
 */
export class SeverityLevel extends ValueObject<SeverityLevelProps> {

    /**
     * Gets the severity level value.
     */
    get value(): SeverityLevelType {
        return this.props.value;
    }

    /**
     * Private constructor to enforce the use of the static create method.
     * @param props - The properties of the SeverityLevel.
     * @private
     */
    private constructor(props: SeverityLevelProps) {
        super(props);
    }

    /**
     * Checks if the provided value is a supported severity level.
     * @param value - The severity level value to check.
     */
    public static isSupported(value: string): value is SeverityLevelType {
        return ["Minor", "Major", "Critical"].includes(value);
    }

    /**
     * Creates a new SeverityLevel value object after validating the input.
     * @param value - The severity level value to create.
     */
    public static create(value: string): Result<SeverityLevel> {
        const guardResult = Guard.againstNullOrUndefined(value, "severity level");
        if (!guardResult.succeeded) {
            return Result.fail<SeverityLevel>(guardResult.message);
        }

        const normalized = value.trim();

        if (!SeverityLevel.isSupported(normalized)) {
            return Result.fail<SeverityLevel>(`Unsupported severity level '${value}'.`);
        }

        return Result.ok<SeverityLevel>(new SeverityLevel({value: normalized as SeverityLevelType}));
    }
}