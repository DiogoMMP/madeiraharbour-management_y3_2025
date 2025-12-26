import {Mapper} from "../core/infra/Mapper.js";
import {ComplementaryTaskCategory} from "../domain/ComplementaryTaskCategory/Entities/ComplementaryTaskCategory.js";
import {TaskCategoryName} from "../domain/ComplementaryTaskCategory/ValueObjects/TaskCategoryName.js";
import {TaskCategoryDescription} from "../domain/ComplementaryTaskCategory/ValueObjects/TaskCategoryDescription.js";
import {TaskDuration} from "../domain/ComplementaryTaskCategory/ValueObjects/TaskDuration.js";
import {UniqueEntityID} from "../core/domain/UniqueEntityID.js";
import type {IComplementaryTaskCategoryPersistence} from "../dataschema/IComplementaryTaskCategory.js";
import type {IComplementaryTaskCategoryDTO} from "../dto/IComplementaryTaskCategoryDTO.js";

/**
 * Mapper for ComplementaryTaskCategory aggregate.
 * Converts between domain model, persistence model, and DTO.
 */
export class ComplementaryTaskCategoryMap implements Mapper<ComplementaryTaskCategory> {
    /**
     * Converts a persistence document to a domain ComplementaryTaskCategory.
     * @param raw - The persistence document from MongoDB.
     * @returns The ComplementaryTaskCategory domain object or null if conversion fails.
     */
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    public static async toDomain(raw: any): Promise<ComplementaryTaskCategory | null> {
        if (!raw) return null;

        // Name
        const nameResult = TaskCategoryName.create(raw.name);
        if ((nameResult as any).isFailure) return null;

        // Description
        const description = typeof raw.description === 'string' ? TaskCategoryDescription.create(raw.description) : raw.description;
        if (!description) return null;

        // Duration (optional) - raw.duration may be object or null
        let durationVo: TaskDuration | undefined = undefined;
        if (raw.duration) {
            const dur = raw.duration as any;
            const value = dur.duration ?? dur.value; // support both keys
            const unit = dur.unit as string;
            const durResult = TaskDuration.create(Number(value), unit as any);
            if (durResult.isFailure) return null;
            durationVo = durResult.getValue();
        }

        const categoryResult = ComplementaryTaskCategory.create(
            {
                name: nameResult.getValue(),
                description,
                duration: durationVo
            },
            raw.domainId ? new UniqueEntityID(raw.domainId) : undefined
        );

        if (categoryResult.isFailure) {
            console.error('[ComplementaryTaskCategoryMap] Failed to create category:', categoryResult.error);
            return null;
        }
        return categoryResult.getValue();
    }

    /**
     * Converts a ComplementaryTaskCategory domain object to a persistence document.
     * @param category - The ComplementaryTaskCategory domain object.
     * @returns The persistence document for MongoDB.
     */
    public static toPersistence(category: ComplementaryTaskCategory): IComplementaryTaskCategoryPersistence {
        return {
            domainId: category.id.toString(),
            name: category.name.value,
            description: category.description.value,
            duration: category.duration ? { duration: category.duration.value, unit: category.duration.unit } : undefined
        } as IComplementaryTaskCategoryPersistence;
    }

    /**
     * Converts a ComplementaryTaskCategory domain object to a DTO for API responses.
     * @param category - The ComplementaryTaskCategory domain object.
     * @returns The DTO for the complementary task category.
     */
    public static toDTO(category: ComplementaryTaskCategory): IComplementaryTaskCategoryDTO {
        return {
            id: category.id.toString(),
            name: category.name.value,
            description: category.description.value,
            duration: category.duration ? { duration: category.duration.value, unit: category.duration.unit } : null
        } as IComplementaryTaskCategoryDTO;
    }

    /**
     * Converts a DTO to domain ComplementaryTaskCategory (for creating new categories from API input).
     * @param dto - The ComplementaryTaskCategory DTO.
     * @param id - Optional existing ID.
     * @returns Result containing ComplementaryTaskCategory or error message.
     */
    public static toDomainFromDTO(dto: IComplementaryTaskCategoryDTO, id?: string): ComplementaryTaskCategory | null {
        if (!dto) return null;

        const nameResult = TaskCategoryName.create(dto.name);
        if ((nameResult as any).isFailure) {
            console.error('[ComplementaryTaskCategoryMap] Failed to create name VO:', (nameResult as any).error);
            return null;
        }

        const description = TaskCategoryDescription.create(dto.description);
        if (!description) {
            console.error('[ComplementaryTaskCategoryMap] Failed to create description VO');
            return null;
        }

        let durationVo: TaskDuration | undefined = undefined;
        if (dto.duration) {
            const dur = dto.duration as any;
            const value = dur.duration ?? dur.value;
            const unit = dur.unit as string;
            const durResult = TaskDuration.create(Number(value), unit as any);
            if (durResult.isFailure) {
                console.error('[ComplementaryTaskCategoryMap] Invalid duration in DTO:', durResult.error);
                return null;
            }
            durationVo = durResult.getValue();
        }

        const categoryResult = ComplementaryTaskCategory.create(
            {
                name: nameResult.getValue(),
                description,
                duration: durationVo
            },
            id ? new UniqueEntityID(id) : undefined
        );

        if (categoryResult.isFailure) {
            console.error('[ComplementaryTaskCategoryMap] Failed to create ComplementaryTaskCategory from DTO:', categoryResult.error);
            return null;
        }

        return categoryResult.getValue();
    }
}
