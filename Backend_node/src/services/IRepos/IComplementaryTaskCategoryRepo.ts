import type { ComplementaryTaskCategory } from "../../domain/ComplementaryTaskCategory/Entities/ComplementaryTaskCategory.js";

export default interface IComplementaryTaskCategoryRepo {
    exists(id: string): Promise<boolean>;
    save(complementaryTaskCategory: ComplementaryTaskCategory): Promise<ComplementaryTaskCategory>;
    update(complementaryTaskCategory: ComplementaryTaskCategory): Promise<ComplementaryTaskCategory>;
    findById(id: string): Promise<ComplementaryTaskCategory | null>;
    findAll(): Promise<ComplementaryTaskCategory[]>;
    deleteById(id: string): Promise<boolean>;
    findByName(name: string): Promise<ComplementaryTaskCategory | null>;
}
