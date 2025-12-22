import {IncidentTypeName} from "../ValueObjects/IncidentTypeName.js";
import {IncidentTypeDescription} from "../ValueObjects/IncidentTypeDescription.js";
import {ParentIncidentType} from "../ValueObjects/ParentIncidentType.js";
import {SeverityLevel} from "../ValueObjects/SeverityLevel.js";
import {AggregateRoot} from "../../../core/domain/AggregateRoot.js";
import {UniqueEntityID} from "../../../core/domain/UniqueEntityID.js";
import {Result} from "../../../core/logic/Result.js";
import {Guard} from "../../../core/logic/Guard.js";

/**
 * Interface representing the structure of an Incident Type entity
 */
interface IncidentTypeProps {
    /**
     * Name of the Incident Type
     */
    name: IncidentTypeName;

    /**
     * Description of the Incident Type
     */
    description: IncidentTypeDescription;

    /**
     * Optional parent Incident Type for hierarchical structuring
     */
    parentIncidentType?: ParentIncidentType;

    /**
     * Severity level associated with the Incident Type
     */
    severityLevel: SeverityLevel;
}

/**
 * Aggregate root representing an Incident Type in the system
 */
export class IncidentType extends AggregateRoot<IncidentTypeProps> {

    /**
     * Gets the name of the Incident Type
     */
    get name(): IncidentTypeName {
        return this.props.name;
    }

    /**
     * Gets the description of the Incident Type
     */
    get description(): IncidentTypeDescription {
        return this.props.description;
    }

    /**
     * Gets the parent Incident Type, if any
     */
    get parentIncidentType(): ParentIncidentType | undefined {
        return this.props.parentIncidentType;
    }

    /**
     * Gets the severity level of the Incident Type
     */
    get severityLevel(): SeverityLevel {
        return this.props.severityLevel;
    }

    /**
     * Private constructor to enforce the use of the static create method
     * @param props - Properties of the Incident Type
     * @param id - Optional unique identifier
     * @private
     */
    private constructor(props: IncidentTypeProps, id?: UniqueEntityID) {
        super(props, id);
    }

    /**
     * Static factory method to create a new Incident Type
     * @param props - Properties for the Incident Type
     * @param id - Optional unique identifier
     * @param maxExisting - Optional maximum existing value for validation
     * @returns Result containing the Incident Type or an error message
     */
    public static create(props: {
        // Allow callers to pass either raw values or already-built value objects.
        name: IncidentTypeName | string;
        description: IncidentTypeDescription | string;
        parentIncidentType?: ParentIncidentType;
        severityLevel: SeverityLevel | string;
    }, id?: UniqueEntityID, maxExisting?: number | string): Result<IncidentType> {
        // Basic null/undefined checks for required fields
        const guardedProps = [
            {argument: props.name, argumentName: "name"},
            {argument: props.description, argumentName: "description"},
            {argument: props.severityLevel, argumentName: "severityLevel"}
        ];

        const guardResult = Guard.againstNullOrUndefinedBulk(guardedProps);
        if (!guardResult.succeeded) {
            return Result.fail<IncidentType>(guardResult.message);
        }

        // Build/validate IncidentTypeName
        let nameVo: IncidentTypeName;
        if (typeof props.name === 'string') {
            const nameOrError = IncidentTypeName.create(props.name);
            if (nameOrError.isFailure) {
                return Result.fail<IncidentType>(nameOrError.error as string);
            }
            nameVo = nameOrError.getValue();
        } else {
            nameVo = props.name as IncidentTypeName;
        }

        // Build/trim description (VO's create returns instance directly)
        let descriptionVo: IncidentTypeDescription;
        if (typeof props.description === 'string') {
            descriptionVo = IncidentTypeDescription.create(props.description);
        } else {
            descriptionVo = props.description as IncidentTypeDescription;
        }

        // Validate description is not empty after trimming
        if (!descriptionVo || descriptionVo.value.trim().length === 0) {
            return Result.fail<IncidentType>('Description must be a non-empty string');
        }

        // Parent incident type (optional)
        let parentVo: ParentIncidentType | undefined = undefined;
        if (props.parentIncidentType) {
            parentVo = props.parentIncidentType;
        }

        // Build/validate severity level
        let severityVo: SeverityLevel;
        if (typeof props.severityLevel === 'string') {
            const sevOrError = SeverityLevel.create(props.severityLevel);
            if (sevOrError.isFailure) {
                return Result.fail<IncidentType>(sevOrError.error as string);
            }
            severityVo = sevOrError.getValue();
        } else {
            severityVo = props.severityLevel as SeverityLevel;
        }

        const incidentType = new IncidentType({
            name: nameVo,
            description: descriptionVo,
            parentIncidentType: parentVo,
            severityLevel: severityVo
        }, id);

        return Result.ok<IncidentType>(incidentType);
    }

    /**
     * Updates the name of the Incident Type
     * @param newName - New name value or value object
     * @returns Result indicating success or failure
     */
    public updateName(newName: IncidentTypeName | string): Result<void> {
        let nameVo: IncidentTypeName;
        if (typeof newName === 'string') {
            const nameOrError = IncidentTypeName.create(newName);
            if (nameOrError.isFailure) {
                return Result.fail<void>(nameOrError.error as string);
            }
            nameVo = nameOrError.getValue();
        } else {
            nameVo = newName as IncidentTypeName;
        }

        this.props.name = nameVo;
        return Result.ok<void>();
    }

    /**
     * Updates the description of the Incident Type
     * @param newDescription - New description value or value object
     * @returns Result indicating success or failure
     */
    public updateDescription(newDescription: IncidentTypeDescription | string): Result<void> {
        let descriptionVo: IncidentTypeDescription;
        if (typeof newDescription === 'string') {
            descriptionVo = IncidentTypeDescription.create(newDescription);
        } else {
            descriptionVo = newDescription as IncidentTypeDescription;
        }

        // Validate description is not empty after trimming
        if (!descriptionVo || descriptionVo.value.trim().length === 0) {
            return Result.fail<void>('Description must be a non-empty string');
        }

        this.props.description = descriptionVo;
        return Result.ok<void>();
    }

    /**
     * Updates the parent Incident Type
     * @param newParent - New parent Incident Type value object or undefined
     * @returns Result indicating success
     */
    public updateParentIncidentType(newParent?: ParentIncidentType): Result<void> {
        this.props.parentIncidentType = newParent;
        return Result.ok<void>();
    }

    /**
     * Updates the severity level of the Incident Type
     * @param newSeverityLevel - New severity level value or value object
     * @returns Result indicating success or failure
     */
    public updateSeverityLevel(newSeverityLevel: SeverityLevel | string): Result<void> {
        let severityVo: SeverityLevel;
        if (typeof newSeverityLevel === 'string') {
            const sevOrError = SeverityLevel.create(newSeverityLevel);
            if (sevOrError.isFailure) {
                return Result.fail<void>(sevOrError.error as string);
            }
            severityVo = sevOrError.getValue();
        } else {
            severityVo = newSeverityLevel as SeverityLevel;
        }

        this.props.severityLevel = severityVo;
        return Result.ok<void>();
    }

}