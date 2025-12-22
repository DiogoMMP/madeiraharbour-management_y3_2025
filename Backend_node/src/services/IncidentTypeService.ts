import { Service, Inject } from 'typedi';
import type IIncidentTypeService from './IServices/IIncidentTypeService.js';
import type IIncidentTypeRepo from './IRepos/IIncidentTypeRepo.js';
import { IncidentTypeMap } from '../mappers/IncidentTypeMap.js';
import type {IIncidentTypeDTO, IIncidentTypeInputDTO, IParentIncidentTypeDTO} from '../dto/IIncidentTypeDTO.js';
import { Result } from '../core/logic/Result.js';

/**
 * Service implementation for IncidentType operations.
 */
@Service()
export default class IncidentTypeService implements IIncidentTypeService {
    constructor(
        @Inject('IncidentTypeRepo') private incidentTypeRepo: IIncidentTypeRepo,
        @Inject('logger') private logger: any
    ) {}

    /**
     * Validates the IncidentType input DTO.
     * @param dto - The IncidentType input data transfer object.
     * @private
     * @returns Result indicating success or failure of validation.
     */
    private validateDTO(dto: IIncidentTypeInputDTO): Result<void> {
        if (!dto) return Result.fail<void>('No data provided');

        // Name required
        if (!dto.name || dto.name.trim().length === 0) {
            return Result.fail<void>('Name is required');
        }
        // Reasonable max length for name (assumption: 100 chars)
        if (dto.name.length > 100) {
            return Result.fail<void>('Name must be at most 100 characters');
        }

        // Description optional but limit length (assumption: 1000 chars)
        if (dto.description && dto.description.length > 1000) {
            return Result.fail<void>('Description must be at most 1000 characters');
        }

        // Severity must be present
        if (!dto.severityLevel || String(dto.severityLevel).trim().length === 0) {
            return Result.fail<void>('Severity level is required');
        }

        // If parent provided, ensure parentIncidentTypeId is present (level will be calculated)
        if (dto.parentIncidentType) {
            const p = dto.parentIncidentType;
            if (!p.parentIncidentTypeId || p.parentIncidentTypeId.trim().length === 0) {
                return Result.fail<void>('parentIncidentType.parentIncidentTypeId is required when parentIncidentType is provided');
            }
        }

        return Result.ok<void>();
    }

    /**
     * Creates and saves an IncidentType.
     * Level is calculated automatically based on parent's level.
     * @param inputDTO - The IncidentType input data transfer object.
     * @returns Result containing the created IncidentType DTO with the assigned ID.
     */
    public async createIncidentType(inputDTO: IIncidentTypeInputDTO): Promise<Result<IIncidentTypeDTO>> {
        try {
            this.logger.silly('Creating IncidentType');

            const validation = this.validateDTO(inputDTO);
            if (validation.isFailure) return Result.fail<IIncidentTypeDTO>(validation.error);

            // Build full DTO with calculated level
            let fullParentDTO: IParentIncidentTypeDTO | null = null;
            if (inputDTO.parentIncidentType) {
                const parentId = inputDTO.parentIncidentType.parentIncidentTypeId;

                // Fetch parent to calculate level
                const parent = await this.incidentTypeRepo.findById(parentId);
                if (!parent) return Result.fail<IIncidentTypeDTO>(`Parent IncidentType not found with id=${parentId}`);

                // Calculate level: if parent has no parent (root), level=1; otherwise parent.level+1
                const parentLevel = parent.parentIncidentType ? parent.parentIncidentType.level : 0;
                const calculatedLevel = parentLevel + 1;

                fullParentDTO = {
                    parentIncidentTypeId: parentId,
                    level: calculatedLevel
                };
            }

            // Build full DTO for domain conversion
            const fullDTO: IIncidentTypeDTO = {
                name: inputDTO.name,
                description: inputDTO.description,
                parentIncidentType: fullParentDTO,
                severityLevel: inputDTO.severityLevel
            };

            const domain = IncidentTypeMap.toDomainFromDTO(fullDTO);
            if (domain === null) {
                return Result.fail<IIncidentTypeDTO>('Failed to convert IncidentType DTO to domain');
            }

            const saved = await this.incidentTypeRepo.save(domain);
            const dto = IncidentTypeMap.toDTO(saved);

            this.logger.silly('IncidentType created successfully: %s', saved.id.toString());
            return Result.ok<IIncidentTypeDTO>(dto);
        } catch (e) {
            this.logger.error('Error creating IncidentType: %o', e);
            const errorMessage = e instanceof Error ? e.message : 'Error creating IncidentType';
            return Result.fail<IIncidentTypeDTO>(errorMessage);
        }
    }

    /**
     * Gets an IncidentType by ID.
     * @param id - The IncidentType ID.
     * @returns Result containing the IncidentType DTO or error.
     */
    public async getIncidentTypeById(id: string): Promise<Result<IIncidentTypeDTO>> {
        try {
            this.logger.silly('Getting IncidentType by ID: %s', id);
            const domain = await this.incidentTypeRepo.findById(id);
            if (!domain) return Result.fail<IIncidentTypeDTO>(`IncidentType not found with id=${id}`);
            const dto = IncidentTypeMap.toDTO(domain);
            return Result.ok<IIncidentTypeDTO>(dto);
        } catch (e) {
            this.logger.error('Error getting IncidentType by id %s: %o', id, e);
            const errorMessage = e instanceof Error ? e.message : 'Error getting IncidentType';
            return Result.fail<IIncidentTypeDTO>(errorMessage);
        }
    }

    /**
     * Gets IncidentTypes by Parent IncidentType ID.
     * @param parentIncidentTypeId - The Parent IncidentType ID.
     * @returns Result containing array of IncidentType DTOs with the specified parent ID.
     */
    public async getIncidentTypesByParent(parentIncidentTypeId: string): Promise<Result<IIncidentTypeDTO[]>> {
        try {
            this.logger.silly('Getting IncidentTypes by parent ID: %s', parentIncidentTypeId);
            const domains = await this.incidentTypeRepo.findByParent(parentIncidentTypeId);
            const dtos = domains.map(d => IncidentTypeMap.toDTO(d));
            return Result.ok<IIncidentTypeDTO[]>(dtos);
        } catch (e) {
            this.logger.error('Error getting IncidentTypes by parent %s: %o', parentIncidentTypeId, e);
            const errorMessage = e instanceof Error ? e.message : 'Error getting IncidentTypes by parent';
            return Result.fail<IIncidentTypeDTO[]>(errorMessage);
        }
    }

    /**
     * Gets all IncidentTypes.
     * @returns Result containing array of all IncidentType DTOs.
     */
    public async getAllIncidentTypes(): Promise<Result<IIncidentTypeDTO[]>> {
        try {
            this.logger.silly('Getting all IncidentTypes');
            const domains = await this.incidentTypeRepo.findAll();
            const dtos = domains.map(d => IncidentTypeMap.toDTO(d));
            return Result.ok<IIncidentTypeDTO[]>(dtos);
        } catch (e) {
            this.logger.error('Error getting all IncidentTypes: %o', e);
            const errorMessage = e instanceof Error ? e.message : 'Error getting IncidentTypes';
            return Result.fail<IIncidentTypeDTO[]>(errorMessage);
        }
    }

    /**
     * Updates an existing IncidentType.
     * Level is recalculated if parent changes.
     * @param inputDTO - The IncidentType input data transfer object with updated data.
     * @returns Result containing the updated IncidentType DTO.
     */
    public async updateIncidentType(inputDTO: IIncidentTypeInputDTO): Promise<Result<IIncidentTypeDTO>> {
        try {
            this.logger.silly('Updating IncidentType');

            if (!inputDTO) return Result.fail<IIncidentTypeDTO>('No IncidentType data provided');

            // Extract id from input DTO (controller should inject it)
            const maybeAny: any = inputDTO as any;
            const id = maybeAny.id as string | undefined;
            if (!id) return Result.fail<IIncidentTypeDTO>('Missing id for update');

            // Validate DTO
            const validation = this.validateDTO(inputDTO);
            if (validation.isFailure) return Result.fail<IIncidentTypeDTO>(validation.error);

            // Ensure existing
            const existing = await this.incidentTypeRepo.findById(id);
            if (!existing) return Result.fail<IIncidentTypeDTO>(`IncidentType not found with id=${id}`);

            // Build full DTO with calculated level
            let fullParentDTO: IParentIncidentTypeDTO | null = null;
            if (inputDTO.parentIncidentType) {
                const parentId = inputDTO.parentIncidentType.parentIncidentTypeId;

                // Cannot be its own parent
                if (parentId === id) return Result.fail<IIncidentTypeDTO>('An IncidentType cannot be its own parent');

                // Fetch parent to calculate level
                const parent = await this.incidentTypeRepo.findById(parentId);
                if (!parent) return Result.fail<IIncidentTypeDTO>(`Parent IncidentType not found with id=${parentId}`);

                // Calculate level
                const parentLevel = parent.parentIncidentType ? parent.parentIncidentType.level : 0;
                const calculatedLevel = parentLevel + 1;

                fullParentDTO = {
                    parentIncidentTypeId: parentId,
                    level: calculatedLevel
                };
            }

            // Build full DTO for domain conversion
            const fullDTO: IIncidentTypeDTO = {
                name: inputDTO.name,
                description: inputDTO.description,
                parentIncidentType: fullParentDTO,
                severityLevel: inputDTO.severityLevel
            };

            const domain = IncidentTypeMap.toDomainFromDTO(fullDTO, id);
            if (!domain) return Result.fail<IIncidentTypeDTO>('Failed to map IncidentType DTO to domain for update');

            const updated = await this.incidentTypeRepo.update(domain);
            const dto = IncidentTypeMap.toDTO(updated);
            return Result.ok<IIncidentTypeDTO>(dto);
        } catch (e) {
            this.logger.error('Error updating IncidentType: %o', e);
            const errorMessage = e instanceof Error ? e.message : 'Error updating IncidentType';
            return Result.fail<IIncidentTypeDTO>(errorMessage);
        }
    }

    /**
     * Deletes an IncidentType by ID.
     * @param id - The IncidentType ID.
     * @param cascade - If true, also deletes all descendant incident types recursively.
     * @returns Result with deletion confirmation or count of deleted items if cascade=true.
     */
    public async deleteIncidentTypeById(id: string, cascade = false): Promise<Result<boolean | number>> {
        try {
            this.logger.silly('Deleting IncidentType by id: %s (cascade=%s)', id, cascade);

            if (!id) return Result.fail('ID is required');

            // Check if exists
            const exists = await this.incidentTypeRepo.exists(id);
            if (!exists) return Result.fail(`IncidentType not found with id=${id}`);

            if (cascade) {
                // Cascade delete: remove this node and all descendants
                const deletedCount = await this.incidentTypeRepo.deleteCascade(id);
                this.logger.silly('Cascade deleted %d incident types starting from %s', deletedCount, id);
                return Result.ok<number>(deletedCount);
            } else {
                // Simple delete: only remove this node (fails if it has children)
                const children = await this.incidentTypeRepo.findByParent(id);
                if (children.length > 0) {
                    return Result.fail(`Cannot delete IncidentType ${id}: it has ${children.length} child(ren). Use cascade=true to delete all descendants.`);
                }

                const deleted = await this.incidentTypeRepo.deleteById(id);
                return Result.ok<boolean>(deleted);
            }
        } catch (e) {
            this.logger.error('Error deleting IncidentType by id %s: %o', id, e);
            const errorMessage = e instanceof Error ? e.message : 'Error deleting IncidentType';
            return Result.fail(errorMessage);
        }
    }
}
