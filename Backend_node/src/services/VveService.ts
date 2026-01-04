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

    public async getVvesByDateRange(startDate: string, endDate: string): Promise<Result<IVveDTO[]>> {
        try {
            if (!startDate || !endDate) {
                return Result.fail<IVveDTO[]>('Start date and end date are required');
            }

            const start = new Date(startDate);
            const end = new Date(endDate);

            if (isNaN(start.getTime()) || isNaN(end.getTime())) {
                return Result.fail<IVveDTO[]>('Invalid date format');
            }

            if (start > end) {
                return Result.fail<IVveDTO[]>('Start date must be before end date');
            }

            this.logger.debug('VveService: Fetching VVEs between %s and %s', startDate, endDate);
            const allVves = await this.vveRepo.findAll();
            
            // Filter VVEs by arrivalTime within date range
            const filteredVves = allVves.filter(vve => {
                const arrivalTime = new Date(vve.arrivalTime);
                return arrivalTime >= start && arrivalTime <= end;
            });

            const dtos = filteredVves.map(vve => VveMap.toDTO(vve));

            this.logger.info('VveService: Found %d VVEs between %s and %s', dtos.length, startDate, endDate);
            return Result.ok<IVveDTO[]>(dtos);
        } catch (err: any) {
            this.logger.error('VveService.getVvesByDateRange error: %o', err);
            return Result.fail<IVveDTO[]>(err.message || 'Error fetching VesselVisitExecutions by date range');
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

    public async completeVve(id: string): Promise<Result<IVveDTO>> {
        // Dedicated method requested by UI/Controller; keeps the status string as-is.
        return this.updateVveStatus(id, 'Completed');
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

    /**
     * Updates executed operations for an existing VVE. Writes the operations into the VVE doc and appends a log entry.
     * Also attempts to synchronize status updates to matching OperationPlan operations (by IMO, dock, type and overlap).
     */
    public async updateVveOperations(vveId: string, operationsDto: any[], operatorId: string, notes?: string): Promise<Result<IVveDTO>> {
        try {
            if (!vveId || vveId.trim().length === 0) return Result.fail<IVveDTO>('VVE ID is required');
            if (!operatorId || operatorId.trim().length === 0) return Result.fail<IVveDTO>('Operator ID is required');

            const vve = await this.vveRepo.findById(vveId);
            if (!vve) return Result.fail<IVveDTO>(`VesselVisitExecution not found with id=${vveId}`);

            if (vve.status !== 'InProgress') return Result.fail<IVveDTO>('Only VVEs in InProgress status can be updated with executed operations');

            // Validate provided operations time windows and statuses in the conflict-resolution loop below.

            // Conflict resolution logic vs other VVEs (do not modify OperationPlan)
            // Build list of other operations from all VVEs except current
            const allVves = await this.vveRepo.findAll();
            const otherOps: any[] = [];

            const parseToDate = (val: any): Date | null => {
                if (!val && val !== 0) return null;
                if (val instanceof Date) return Number.isNaN(val.getTime()) ? null : val;
                try {
                    const d = new Date(val);
                    if (Number.isNaN(d.getTime())) return null;
                    return d;
                } catch (e) {
                    return null;
                }
            };

             for (const otherVve of allVves) {
                 if (otherVve.id.toString() === vve.id.toString()) continue;
                 if (!otherVve.operations) continue;
                 for (const o of otherVve.operations) {
                     // support both persisted shapes: { timeWindow: { startISO,endISO } } or { startISO, endISO }
                     const startVal = o.timeWindow?.startISO ?? (o as any).startISO ?? (o as any).start;
                     const endVal = o.timeWindow?.endISO ?? (o as any).endISO ?? (o as any).end;
                     const startDate = parseToDate(startVal);
                     const endDate = parseToDate(endVal);
                     // if other operation has invalid dates, skip it (can't be used for conflict detection)
                     if (!startDate || !endDate) continue;
                     otherOps.push({
                         imo: (o as any).imo,
                         operationType: (o as any).operationType,
                         dockId: (o as any).dockId,
                         start: startDate,
                         end: endDate,
                         assignedResourceId: (o as any).assignedResourceId,
                         assignedStaffId: (o as any).assignedStaffId
                     });
                 }
             }

             // Helper: checks overlap between two intervals
             const intervalsOverlap = (aStart: Date, aEnd: Date, bStart: Date, bEnd: Date): boolean => {
                 return aStart < bEnd && bStart < aEnd;
             };

             // Resolve conflicts for each operation by attempting to shift forward to avoid overlapping otherOps
             const adjustedPersistOps: any[] = [];
             const MAX_SHIFT_MS = 24 * 60 * 60 * 1000; // max 24 hours shift before cancelling
             const BUFFER_MS = 60 * 1000; // 1 minute buffer

             for (const opDto of operationsDto || []) {
                 // parse incoming operation start/end robustly
                 const originalStart = opDto.startISO instanceof Date ? opDto.startISO : parseToDate(opDto.startISO ?? opDto.timeWindow?.startISO ?? opDto.timeWindow?.start);
                 const originalEnd = opDto.endISO instanceof Date ? opDto.endISO : parseToDate(opDto.endISO ?? opDto.timeWindow?.endISO ?? opDto.timeWindow?.end);
                 if (!originalStart || !originalEnd) {
                     return Result.fail<IVveDTO>(`Invalid operation time window for operation IMO=${opDto.imo}`);
                 }
                 const durationMs = originalEnd.getTime() - originalStart.getTime();

                 // Collect conflicting other operations that use same dock and either same resource or same staff
                 const relevantOthers = otherOps.filter(o => o.dockId === opDto.dockId && ( (o.assignedResourceId && o.assignedResourceId === opDto.assignedResourceId) || (o.assignedStaffId && o.assignedStaffId === opDto.assignedStaffId) ));

                 let candidateStart = new Date(originalStart.getTime());
                 let candidateEnd = new Date(candidateStart.getTime() + durationMs);
                 let shifted = false;
                 let cancelled = false;

                 // Try to find a non-overlapping window by shifting forward iteratively across relevantOthers
                 // We'll loop but guard against infinite loops by break conditions
                 let attempts = 0;
                 while (attempts < 100) {
                     const overlapping = relevantOthers.filter(o => intervalsOverlap(candidateStart, candidateEnd, o.start, o.end));
                     if (overlapping.length === 0) break; // found free slot

                     // find the latest end time among overlapping ops and shift start after it
                     const latestEnd = new Date(Math.max(...overlapping.map(o => o.end.getTime())));
                     const nextStart = new Date(latestEnd.getTime() + BUFFER_MS);
                     const shiftAmount = nextStart.getTime() - originalStart.getTime();
                     if (shiftAmount > MAX_SHIFT_MS) {
                         // too much shift -> cancel the operation
                         cancelled = true;
                         break;
                     }
                     candidateStart = nextStart;
                     candidateEnd = new Date(candidateStart.getTime() + durationMs);
                     attempts++;
                 }

                 if (cancelled) {
                     adjustedPersistOps.push({
                         imo: opDto.imo,
                         operationType: opDto.operationType,
                         dockId: opDto.dockId,
                         startISO: originalStart,
                         endISO: originalEnd,
                         assignedResourceId: opDto.assignedResourceId,
                         assignedStaffId: opDto.assignedStaffId,
                         status: 'Canceled'
                     });
                     // also add a brief log note
                     this.logger.info('VveService.updateVveOperations: Operation canceled due to irreconcilable conflicts: %o', { vveId, imo: opDto.imo, dockId: opDto.dockId });
                 } else if (candidateStart.getTime() !== originalStart.getTime()) {
                     // delayed because we had to shift
                     adjustedPersistOps.push({
                         imo: opDto.imo,
                         operationType: opDto.operationType,
                         dockId: opDto.dockId,
                         startISO: candidateStart,
                         endISO: candidateEnd,
                         assignedResourceId: opDto.assignedResourceId,
                         assignedStaffId: opDto.assignedStaffId,
                         status: 'Delayed'
                     });
                     shifted = true;
                     this.logger.info('VveService.updateVveOperations: Operation delayed to avoid conflict: %o', { vveId, imo: opDto.imo, dockId: opDto.dockId, newStart: candidateStart.toISOString() });
                 } else {
                     // no conflict, keep original
                     adjustedPersistOps.push({
                         imo: opDto.imo,
                         operationType: opDto.operationType,
                         dockId: opDto.dockId,
                         startISO: originalStart,
                         endISO: originalEnd,
                         assignedResourceId: opDto.assignedResourceId,
                         assignedStaffId: opDto.assignedStaffId,
                         status: opDto.status
                     });
                 }
             }

            const updated = await this.vveRepo.updateOperations(vveId, adjustedPersistOps, operatorId, notes ?? `Operations updated by ${operatorId}`);
            if (!updated) return Result.fail<IVveDTO>('Failed to persist operations on VVE');
            // Note: No OperationPlan modifications here. Backend only adjusts VVE operations (delay/cancel) to resolve conflicts with other VVEs.

            const dto = VveMap.toDTO(updated);
            return Result.ok<IVveDTO>(dto);
        } catch (err: any) {
            this.logger.error('VveService.updateVveOperations error: %o', err);
            return Result.fail<IVveDTO>(err.message || 'Error updating VVE operations');
        }
    }
    
    
}
