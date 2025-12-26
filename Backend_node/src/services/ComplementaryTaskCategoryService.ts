import { Service, Inject } from 'typedi';
import type IComplementaryTaskCategoryService from './IServices/IComplementaryTaskCategoryService.js';
import type IComplementaryTaskCategoryRepo from './IRepos/IComplementaryTaskCategoryRepo.js';
import { ComplementaryTaskCategoryMap } from '../mappers/ComplementaryTaskCategoryMap.js';
import type { IComplementaryTaskCategoryDTO, IComplementaryTaskCategoryInputDTO } from '../dto/IComplementaryTaskCategoryDTO.js';
import { Result } from '../core/logic/Result.js';

/**
 * Service implementation for ComplementaryTaskCategory operations.
 */
@Service()
export default class ComplementaryTaskCategoryService implements IComplementaryTaskCategoryService {
    constructor(
        @Inject('ComplementaryTaskCategoryRepo') private complementaryTaskCategoryRepo: IComplementaryTaskCategoryRepo,
        @Inject('logger') private logger: any
    ) {}

    /**
     * Validates ComplementaryTaskCategory input DTO.
     */
    private validateDTO(dto: IComplementaryTaskCategoryInputDTO): Result<void> {
        if (!dto) return Result.fail<void>('No data provided');

        // Name required
        if (!dto.name || dto.name.trim().length === 0) {
            return Result.fail<void>('Name is required');
        }
        if (dto.name.length > 100) return Result.fail<void>('Name must be at most 100 characters');

        // Description required and non-empty
        if (!dto.description || dto.description.trim().length === 0) {
            return Result.fail<void>('Description is required');
        }
        if (dto.description.length > 1000) return Result.fail<void>('Description must be at most 1000 characters');

        // Duration optional but if present validate structure
        if (dto.duration) {
            if (!Number.isFinite(dto.duration.duration) || !['minutes','hours','days'].includes(dto.duration.unit)) {
                return Result.fail<void>('Invalid duration format');
            }
        }

        return Result.ok<void>();
    }

    /**
     * Create a new ComplementaryTaskCategory.
     */
    public async createComplementaryTaskCategory(inputDTO: IComplementaryTaskCategoryInputDTO): Promise<Result<IComplementaryTaskCategoryDTO>> {
        try {
            this.logger.silly('Creating ComplementaryTaskCategory');
            const validation = this.validateDTO(inputDTO);
            if (validation.isFailure) return Result.fail<IComplementaryTaskCategoryDTO>(validation.error);

            const domain = ComplementaryTaskCategoryMap.toDomainFromDTO(inputDTO as any);
            if (!domain) return Result.fail<IComplementaryTaskCategoryDTO>('Failed to map DTO to domain');

            // ensure no duplicate name
            const existing = await this.complementaryTaskCategoryRepo.findByName(domain.name.value);
            if (existing) return Result.fail<IComplementaryTaskCategoryDTO>('ComplementaryTaskCategory with the same name already exists');

            const saved = await this.complementaryTaskCategoryRepo.save(domain);
            const dto = ComplementaryTaskCategoryMap.toDTO(saved);
            return Result.ok<IComplementaryTaskCategoryDTO>(dto);
        } catch (e) {
            this.logger.error('Error creating ComplementaryTaskCategory: %o', e);
            const errorMessage = e instanceof Error ? e.message : 'Error creating ComplementaryTaskCategory';
            return Result.fail<IComplementaryTaskCategoryDTO>(errorMessage);
        }
    }

    /**
     * Get ComplementaryTaskCategory by id.
     */
    public async getComplementaryTaskCategoryById(id: string): Promise<Result<IComplementaryTaskCategoryDTO>> {
        try {
            this.logger.silly('Getting ComplementaryTaskCategory by ID: %s', id);
            const domain = await this.complementaryTaskCategoryRepo.findById(id);
            if (!domain) return Result.fail<IComplementaryTaskCategoryDTO>(`ComplementaryTaskCategory not found with id=${id}`);
            const dto = ComplementaryTaskCategoryMap.toDTO(domain);
            return Result.ok<IComplementaryTaskCategoryDTO>(dto);
        } catch (e) {
            this.logger.error('Error getting ComplementaryTaskCategory by id %s: %o', id, e);
            const errorMessage = e instanceof Error ? e.message : 'Error getting ComplementaryTaskCategory';
            return Result.fail<IComplementaryTaskCategoryDTO>(errorMessage);
        }
    }

    /**
     * Get ComplementaryTaskCategory by name (case-insensitive exact match).
     */
    public async getComplementaryTaskCategoryByName(name: string): Promise<Result<IComplementaryTaskCategoryDTO | null>> {
        try {
            this.logger.silly('Getting ComplementaryTaskCategory by name: %s', name);
            const domain = await this.complementaryTaskCategoryRepo.findByName(name);
            if (!domain) return Result.ok<IComplementaryTaskCategoryDTO | null>(null);
            const dto = ComplementaryTaskCategoryMap.toDTO(domain);
            return Result.ok<IComplementaryTaskCategoryDTO | null>(dto);
        } catch (e) {
            this.logger.error('Error getting ComplementaryTaskCategory by name %s: %o', name, e);
            const errorMessage = e instanceof Error ? e.message : 'Error getting ComplementaryTaskCategory by name';
            return Result.fail<IComplementaryTaskCategoryDTO | null>(errorMessage);
        }
    }

    /**
     * Get all ComplementaryTaskCategories.
     */
    public async getAllComplementaryTaskCategories(): Promise<Result<IComplementaryTaskCategoryDTO[]>> {
        try {
            this.logger.silly('Getting all ComplementaryTaskCategories');
            const domains = await this.complementaryTaskCategoryRepo.findAll();
            const dtos = domains.map(d => ComplementaryTaskCategoryMap.toDTO(d));
            return Result.ok<IComplementaryTaskCategoryDTO[]>(dtos);
        } catch (e) {
            this.logger.error('Error getting all ComplementaryTaskCategories: %o', e);
            const errorMessage = e instanceof Error ? e.message : 'Error getting ComplementaryTaskCategories';
            return Result.fail<IComplementaryTaskCategoryDTO[]>(errorMessage);
        }
    }

    /**
     * Update a ComplementaryTaskCategory.
     */
    public async updateComplementaryTaskCategory(inputDTO: IComplementaryTaskCategoryInputDTO & { id?: string }): Promise<Result<IComplementaryTaskCategoryDTO>> {
        try {
            this.logger.silly('Updating ComplementaryTaskCategory');
            if (!inputDTO) return Result.fail<IComplementaryTaskCategoryDTO>('No data provided');

            const id = (inputDTO as any).id as string | undefined;
            if (!id) return Result.fail<IComplementaryTaskCategoryDTO>('Missing id for update');

            const validation = this.validateDTO(inputDTO);
            if (validation.isFailure) return Result.fail<IComplementaryTaskCategoryDTO>(validation.error);

            const existing = await this.complementaryTaskCategoryRepo.findById(id);
            if (!existing) return Result.fail<IComplementaryTaskCategoryDTO>(`ComplementaryTaskCategory not found with id=${id}`);

            // If name changed, ensure uniqueness
            const dtoAny: any = inputDTO as any;
            if (dtoAny.name && dtoAny.name.trim().toLowerCase() !== existing.name.value.trim().toLowerCase()) {
                const conflict = await this.complementaryTaskCategoryRepo.findByName(dtoAny.name);
                if (conflict) return Result.fail<IComplementaryTaskCategoryDTO>('Another ComplementaryTaskCategory with the same name already exists');
            }

            const domain = ComplementaryTaskCategoryMap.toDomainFromDTO(inputDTO as any, id);
            if (!domain) return Result.fail<IComplementaryTaskCategoryDTO>('Failed to map DTO to domain for update');

            const updated = await this.complementaryTaskCategoryRepo.update(domain);
            const dto = ComplementaryTaskCategoryMap.toDTO(updated);
            return Result.ok<IComplementaryTaskCategoryDTO>(dto);
        } catch (e) {
            this.logger.error('Error updating ComplementaryTaskCategory: %o', e);
            const errorMessage = e instanceof Error ? e.message : 'Error updating ComplementaryTaskCategory';
            return Result.fail<IComplementaryTaskCategoryDTO>(errorMessage);
        }
    }

    /**
     * Delete a ComplementaryTaskCategory by id.
     */
    public async deleteComplementaryTaskCategoryById(id: string): Promise<Result<boolean>> {
        try {
            this.logger.silly('Deleting ComplementaryTaskCategory by id: %s', id);
            if (!id) return Result.fail<boolean>('ID is required');

            const existing = await this.complementaryTaskCategoryRepo.findById(id);
            if (!existing) return Result.fail<boolean>(`ComplementaryTaskCategory not found with id=${id}`);

            const deleted = await this.complementaryTaskCategoryRepo.deleteById(id);
            return Result.ok<boolean>(deleted);
        } catch (e) {
            this.logger.error('Error deleting ComplementaryTaskCategory by id %s: %o', id, e);
            const errorMessage = e instanceof Error ? e.message : 'Error deleting ComplementaryTaskCategory';
            return Result.fail<boolean>(errorMessage);
        }
    }
}
