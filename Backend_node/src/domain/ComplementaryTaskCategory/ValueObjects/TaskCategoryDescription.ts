import {ValueObject} from "../../../core/domain/ValueObject.js";

/**
 * Properties required to create an TaskCategoryDescription value object.
 */
interface DescriptionProps {
    value: string;
}

/**
 * Value Object representing the description of an Incident Type.
 */
export class TaskCategoryDescription extends ValueObject<DescriptionProps> {

    /**
     * Gets the description value.
     */
    get value(): string {
        return this.props.value;
    }

    /**
     * Private constructor to enforce the use of the static create method.
     * @param props - The properties of the TaskCategoryDescription.
     * @private
     */
    private constructor(props: DescriptionProps) {
        super(props);
    }

    /**
     * Creates a new TaskCategoryDescription value object.
     * Maximum length: 1000 characters.
     * @param value - The description value to create.
     */
    public static create(value: string): TaskCategoryDescription {
        // Handle null/undefined
        if (!value) {
            return new TaskCategoryDescription({value: ''});
        }

        const trimmedValue = value.trim();

        // Validate max length (1000 characters)
        if (trimmedValue.length > 1000) {
            const truncated = trimmedValue.substring(0, 1000);
            return new TaskCategoryDescription({value: truncated});
        }

        return new TaskCategoryDescription({value: trimmedValue});
    }
}