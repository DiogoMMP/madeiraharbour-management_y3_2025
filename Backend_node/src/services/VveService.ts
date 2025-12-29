import { Service, Inject } from 'typedi';
import type IVveService from './IServices/IVveService.js';
import type IVveRepo from './IRepos/IVveRepo.js';
import { VveMap } from '../mappers/VveMap.js';
import type { IVveDTO, IVveInputDTO } from '../dto/IVveDTO.js';
import { Result } from '../core/logic/Result.js';

@Service()
export default class VveService implements IVveService {
    constructor(
        @Inject('VveRepo') private vveRepo: IVveRepo,
        @Inject('logger') private logger: any
    ) {}

    private validateDTO(dto: IVveInputDTO): Result<void> {
        if (!dto) return Result.fail<void>('No data provided');

        if (!dto.vvnId || dto.vvnId.trim().length === 0) {
            return Result.fail<void>('VVN ID is required');
        }

        if (!dto.vesselIMO || dto.vesselIMO.trim().length === 0) {
            return Result.fail<void>('Vessel IMO is required');
        }

        if (!dto.arrivalTime) {
            return Result.fail<void>('Arrival time is required');
        }

        const arrivalDate = new Date(dto.arrivalTime);
        if (isNaN(arrivalDate.getTime())) {
            return Result.fail<void>('Arrival time must be a valid date');
        }

        if (!dto.userId || dto.userId.trim().length === 0) {
            return Result.fail<void>('User ID is required');
        }

        return Result.ok<void>();
    }

    public async createVve(inputDTO: IVveInputDTO): Promise<Result<IVveDTO>> {
        try {
            this.logger.silly('Creating VesselVisitExecution');

            const validation = this.validateDTO(inputDTO);
            if (validation.isFailure) {
                return Result.fail<IVveDTO>(validation.error);
            }

            const arrivalTime = new Date(inputDTO.arrivalTime);

            const vve = VveMap.toDomainFromDTO({
                vvnId: inputDTO.vvnId,
                vesselIMO: inputDTO.vesselIMO,
                arrivalTime: arrivalTime,
                userId: inputDTO.userId,
                status: inputDTO.status || 'InProgress'
            });

            if (!vve) {
                return Result.fail<IVveDTO>('Failed to create VesselVisitExecution domain entity');
            }

            const savedVve = await this.vveRepo.save(vve);

            const dto = VveMap.toDTO(savedVve);
            return Result.ok<IVveDTO>(dto);
        } catch (err: any) {
            this.logger.error('VveService.createVve error: %o', err);
            return Result.fail<IVveDTO>(err.message || 'Error creating VesselVisitExecution');
        }
    }

    public async getVveById(id: string): Promise<Result<IVveDTO>> {
        try {
            if (!id || id.trim().length === 0) {
                return Result.fail<IVveDTO>('ID is required');
            }

            const vve = await this.vveRepo.findById(id);
            if (!vve) {
                return Result.fail<IVveDTO>(`VesselVisitExecution not found with id=${id}`);
            }

            const dto = VveMap.toDTO(vve);
            return Result.ok<IVveDTO>(dto);
        } catch (err: any) {
            this.logger.error('VveService.getVveById error: %o', err);
            return Result.fail<IVveDTO>(err.message || 'Error fetching VesselVisitExecution');
        }
    }

    public async getAllVves(): Promise<Result<IVveDTO[]>> {
        try {
            const vves = await this.vveRepo.findAll();
            const dtos = vves.map(vve => VveMap.toDTO(vve));
            return Result.ok<IVveDTO[]>(dtos);
        } catch (err: any) {
            this.logger.error('VveService.getAllVves error: %o', err);
            return Result.fail<IVveDTO[]>(err.message || 'Error fetching VesselVisitExecutions');
        }
    }

    public async getVvesByVvnId(vvnId: string): Promise<Result<IVveDTO[]>> {
        try {
            if (!vvnId || vvnId.trim().length === 0) {
                return Result.fail<IVveDTO[]>('VVN ID is required');
            }

            this.logger.debug('VveService: Fetching VVEs for VVN: %s', vvnId);
            const vves = await this.vveRepo.findByVvnId(vvnId);
            const dtos = vves.map(vve => VveMap.toDTO(vve));

            this.logger.info('VveService: Found %d VVEs for VVN: %s', dtos.length, vvnId);
            return Result.ok<IVveDTO[]>(dtos);
        } catch (err: any) {
            this.logger.error('VveService.getVvesByVvnId error: %o', err);
            return Result.fail<IVveDTO[]>(err.message || 'Error fetching VesselVisitExecutions by VVN');
        }
    }

    public async updateVveStatus(id: string, newStatus: string): Promise<Result<IVveDTO>> {
        try {
            if (!id || id.trim().length === 0) {
                return Result.fail<IVveDTO>('ID is required');
            }

            if (!newStatus || newStatus.trim().length === 0) {
                return Result.fail<IVveDTO>('Status is required');
            }

            this.logger.debug('VveService: Updating VVE %s status to: %s', id, newStatus);

            const vve = await this.vveRepo.findById(id);
            if (!vve) {
                return Result.fail<IVveDTO>(`VesselVisitExecution not found with id=${id}`);
            }

            // Update the status by creating a new entity with updated data
            const updatedVve = VveMap.toDomainFromDTO({
                vveId: vve.id.toString(),
                vvnId: vve.vvnId,
                arrivalTime: vve.arrivalTime,
                userId: vve.userId,
                status: newStatus
            });

            if (!updatedVve) {
                return Result.fail<IVveDTO>('Failed to update VesselVisitExecution status');
            }

            const savedVve = await this.vveRepo.save(updatedVve);
            const dto = VveMap.toDTO(savedVve);

            this.logger.info('VveService: Successfully updated VVE %s status to: %s', id, newStatus);
            return Result.ok<IVveDTO>(dto);
        } catch (err: any) {
            this.logger.error('VveService.updateVveStatus error: %o', err);
            return Result.fail<IVveDTO>(err.message || 'Error updating VesselVisitExecution status');
        }
    }

    /**
     * Updates the berth information for a specific VesselVisitExecution.
     * @param vveId - The VesselVisitExecution ID.
     * @param dockId - The Dock ID.
     * @param actualArrive - The actual arrival time.
     * @param timestamp - The timestamp of the update.
     * @param userId - The user ID making the update.
     * @param notes - Additional notes for the update.
     * @returns Result containing the updated VesselVisitExecution DTO or error.
     */
    public async updateBerthInfo(vveId: string, dockId: string, actualArrive: string, timestamp: string, userId: string,
                            notes?: string): Promise<Result<IVveDTO>> {
        try {
            const updatedVve = await this.vveRepo.updateBerthInfo(vveId, dockId, actualArrive, timestamp, userId, notes);
            if (!updatedVve) {
                return Result.fail<IVveDTO>('Failed to update berth information');
            }

            const dto = VveMap.toDTO(updatedVve);
            return Result.ok<IVveDTO>(dto);
        } catch (err: any) {
            this.logger.error('VveService.updateBerthInfo error: %o', err);
            return Result.fail<IVveDTO>(err.message || 'Error updating berth information');
        }
    }
}