import {TaskCategoryName} from "../ValueObjects/TaskCategoryName.js";
import {TaskCategoryDescription} from "../ValueObjects/TaskCategoryDescription.js";
import {TaskDuration} from "../ValueObjects/TaskDuration.js";
import {AggregateRoot} from "../../../core/domain/AggregateRoot.js";
import {UniqueEntityID} from "../../../core/domain/UniqueEntityID.js";
import {Result} from "../../../core/logic/Result.js";
import {Guard} from "../../../core/logic/Guard.js";

interface ComplementaryTaskCategoryProps {
    /**
     * Name of the Complementary Task Category
     */
    name: TaskCategoryName;

    /**
     * Description of the Complementary Task Category
     */
    description: TaskCategoryDescription;

    /**
     * Optional duration associated with the Complementary Task Category
     */
    duration?: TaskDuration;
}

export class ComplementaryTaskCategory extends AggregateRoot<ComplementaryTaskCategoryProps> {

    /**
     * Gets the name of the Complementary Task Category
     */
    get name() {
        return this.props.name;
    }

    /**
     * Gets the description of the Complementary Task Category
     */
    get description() {
        return this.props.description;
    }

    /**
     * Gets the duration of the Complementary Task Category, if any
     */
    get duration() {
        return this.props.duration;
    }

    /**
     * Private constructor to enforce the use of the static create method
     * @param props - Properties of the Complementary Task Category
     * @param id - Optional unique identifier
     * @private
     */
    private constructor(props: ComplementaryTaskCategoryProps, id?: UniqueEntityID) {
        super(props, id);
    }

    /**
     * Static factory method to create a new Complementary Task Category
     * @param props - Properties of the Complementary Task Category
     * @param id - Optional unique identifier
     * @returns Result containing the created Complementary Task Category or an error message
     */
    public static create(props: {
        name: TaskCategoryName | string;
        description: TaskCategoryDescription | string;
        duration?: TaskDuration | { value: number; unit: 'minutes' | 'hours' | 'days' };
    }, id?: UniqueEntityID): Result<ComplementaryTaskCategory> {
        const guardedProps = [
            { argument: props.name, argumentName: 'name' },
            { argument: props.description, argumentName: 'description' }
        ];

        const guardResult = Guard.againstNullOrUndefinedBulk(guardedProps);
        if (!guardResult.succeeded) {
            return Result.fail<ComplementaryTaskCategory>(guardResult.message);
        }

        // Build/validate TaskCategoryName
        let nameVo: TaskCategoryName;
        if (typeof props.name === 'string') {
            const nameOrError = TaskCategoryName.create(props.name);
            if (nameOrError.isFailure) {
                return Result.fail<ComplementaryTaskCategory>(nameOrError.error as string);
            }
            nameVo = nameOrError.getValue();
        } else {
            nameVo = props.name as TaskCategoryName;
        }

        // Build/trim description (VO's create may return instance directly)
        let descriptionVo: TaskCategoryDescription;
        if (typeof props.description === 'string') {
            descriptionVo = TaskCategoryDescription.create(props.description);
        } else {
            descriptionVo = props.description as TaskCategoryDescription;
        }

        // Validate description is not empty after trimming
        if (!descriptionVo || descriptionVo.value.trim().length === 0) {
            return Result.fail<ComplementaryTaskCategory>('Description must be a non-empty string');
        }

        // Optional duration handling
        let durationVo: TaskDuration | undefined = undefined;
        if (props.duration) {
            // If already a TaskDuration instance, accept it; if it's a plain object, build via TaskDuration.create
            const durAny = props.duration as any;
            // Support both shapes used across the codebase: { value, unit } and { duration, unit }
            if (durAny && ('unit' in durAny) && (('value' in durAny) || ('duration' in durAny))) {
                const rawValue = ('duration' in durAny) ? durAny.duration : durAny.value;
                const value = Number(rawValue);
                const unit = durAny.unit as 'minutes' | 'hours' | 'days';
                const durationOrError = TaskDuration.create(value, unit);
                if (durationOrError.isFailure) {
                    return Result.fail<ComplementaryTaskCategory>(durationOrError.error as string);
                }
                durationVo = durationOrError.getValue();
            }
        }

        const category = new ComplementaryTaskCategory({
            name: nameVo,
            description: descriptionVo,
            duration: durationVo
        }, id);

        return Result.ok<ComplementaryTaskCategory>(category);
    }
}