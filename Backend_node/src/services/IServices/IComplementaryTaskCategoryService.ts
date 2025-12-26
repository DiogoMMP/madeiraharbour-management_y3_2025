import type {IComplementaryTaskCategoryDTO, IComplementaryTaskCategoryInputDTO} from '../../dto/IComplementaryTaskCategoryDTO.js';
import {Result} from '../../core/logic/Result.js';

/**
 * Service interface for ComplementaryTaskCategory operations.
 * Provides CRUD operations for Complementary Task Category entity.
 */
export default interface IComplementaryTaskCategoryService {

    /**
     * Creates and saves a ComplementaryTaskCategory.
     * @param inputDTO - The ComplementaryTaskCategory input data transfer object.
     * @returns Result containing the created ComplementaryTaskCategory DTO with the assigned ID.
     */
    createComplementaryTaskCategory(inputDTO: IComplementaryTaskCategoryInputDTO): Promise<Result<IComplementaryTaskCategoryDTO>>;

    /**
     * Gets a ComplementaryTaskCategory by ID.
     * @param id - The ComplementaryTaskCategory ID.
     * @returns Result containing the ComplementaryTaskCategory DTO or error.
     */
    getComplementaryTaskCategoryById(id: string): Promise<Result<IComplementaryTaskCategoryDTO>>;

    /**
     * Gets all ComplementaryTaskCategories.
     * @returns Result containing array of ComplementaryTaskCategory DTOs.
     */
    getAllComplementaryTaskCategories(): Promise<Result<IComplementaryTaskCategoryDTO[]>>;

    /**
     * Gets a ComplementaryTaskCategory by name (case-insensitive exact match).
     * @param name - The name to search for.
     * @returns Result containing the ComplementaryTaskCategory DTO or error.
     */
    getComplementaryTaskCategoryByName(name: string): Promise<Result<IComplementaryTaskCategoryDTO | null>>;

    /**
     * Updates an existing ComplementaryTaskCategory.
     * @param inputDTO - The ComplementaryTaskCategory input data transfer object with updated data (must include id if required by implementation).
     * @returns Result containing the updated ComplementaryTaskCategory DTO.
     */
    updateComplementaryTaskCategory(inputDTO: IComplementaryTaskCategoryInputDTO & { id?: string }): Promise<Result<IComplementaryTaskCategoryDTO>>;

    /**
     * Deletes a ComplementaryTaskCategory by ID.
     * @param id - The ComplementaryTaskCategory ID.
     * @returns Result indicating success (true if deleted, false if not found).
     */
    deleteComplementaryTaskCategoryById(id: string): Promise<Result<boolean>>;
}