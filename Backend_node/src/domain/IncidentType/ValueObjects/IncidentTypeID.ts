import { Entity } from "../../../core/domain/Entity.js";
import { UniqueEntityID } from "../../../core/domain/UniqueEntityID.js";
import { Result } from "../../../core/logic/Result.js";
import { Guard } from "../../../core/logic/Guard.js";
import { createIdPattern } from "../../../utils/IDGenerator_IncidentType.js";

/**
 * Domain-level typed identifier for IncidentType.
 */
export class IncidentTypeID extends Entity<any> {
    get id(): UniqueEntityID {
        return this._id;
    }

    private constructor(id?: UniqueEntityID) {
        super(null, id);
    }

    /**
     * Factory to create an IncidentTypeID from a string id.
     * Validates format (T-INC###).
     */
    public static create(id?: string): Result<IncidentTypeID> {
        const guardResult = Guard.againstNullOrUndefined(id, 'incidentTypeId');
        if (!guardResult.succeeded) {
            return Result.fail<IncidentTypeID>(guardResult.message);
        }
        const trimmed = id!.trim();
        const pattern = createIdPattern();
        if (!pattern.test(trimmed)) {
            return Result.fail<IncidentTypeID>("incidentTypeId must match pattern T-INC###");
        }
        return Result.ok<IncidentTypeID>(new IncidentTypeID(new UniqueEntityID(trimmed)));
    }
}