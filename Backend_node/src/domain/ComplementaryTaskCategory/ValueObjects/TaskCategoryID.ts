import { Entity } from "../../../core/domain/Entity.js";
import { UniqueEntityID } from "../../../core/domain/UniqueEntityID.js";
import { Result } from "../../../core/logic/Result.js";
import { Guard } from "../../../core/logic/Guard.js";
import { createIdPattern } from "../../../utils/IDGenerator_3Digits.js";

const PREFIX = 'CTC';

/**
 * Domain-level typed identifier for ComplementaryTaskCategory.
 */
export class TaskCategoryID extends Entity<any> {

    get id(): UniqueEntityID {
        return this._id;
    }

    private constructor(id?: UniqueEntityID) {
        super(null, id);
    }

    /**
     * Factory to create an TaskCategoryID from a string id.
     * Validates format (CTC###).
     */
    public static create(id?: string): Result<TaskCategoryID> {
        const guardResult = Guard.againstNullOrUndefined(id, 'taskCategoryId');
        if (!guardResult.succeeded) {
            return Result.fail<TaskCategoryID>(guardResult.message);
        }
        const trimmed = id!.trim();
        const pattern = createIdPattern(PREFIX);
        if (!pattern.test(trimmed)) {
            return Result.fail<TaskCategoryID>("taskCategoryID must match pattern CTC###");
        }
        return Result.ok<TaskCategoryID>(new TaskCategoryID(new UniqueEntityID(trimmed)));
    }
}