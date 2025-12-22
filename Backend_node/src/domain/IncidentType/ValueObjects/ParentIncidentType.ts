import type {IncidentTypeID} from "./IncidentTypeID.js";
import {ValueObject} from "../../../core/domain/ValueObject.js";

/**
 * Properties required to create a ParentIncidentType value object.
 */
interface ParentIncidentTypeProps {
    parentIncidentTypeId: IncidentTypeID;
    level: number;
}

/**
 * Value Object representing a Parent Incident Type with its level in the hierarchy.
 */
export class ParentIncidentType extends ValueObject<ParentIncidentTypeProps>{

    /**
     * Gets the ID of the parent incident type.
     */
    get parentIncidentTypeId(): IncidentTypeID {
        return this.props.parentIncidentTypeId;
    }

    /**
     * Gets the level of the parent incident type in the hierarchy.
     */
    get level(): number {
        return this.props.level;
    }

    /**
     * Private constructor to enforce the use of the static create method.
     * @param props - The properties of the ParentIncidentType.
     * @private
     */
    private constructor(props: ParentIncidentTypeProps) {
        super(props);
    }

    /**
     * Creates a new ParentIncidentType value object.
     * @param parentIncidentTypeId - The ID of the parent incident type (IncidentTypeID VO).
     * @param level - The level of the parent incident type in the hierarchy.
     */
    public static create(parentIncidentTypeId: IncidentTypeID, level: number): ParentIncidentType {
        return new ParentIncidentType({parentIncidentTypeId, level});
    }
}