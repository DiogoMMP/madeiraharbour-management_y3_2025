import { Mapper } from '../core/infra/Mapper.js';
import { VesselVisitExecution } from '../domain/VesselVisitExecution/Entities/VesselVisitExecution.js';
import { UniqueEntityID } from '../core/domain/UniqueEntityID.js';
import type { IVvePersistence } from '../dataschema/IVvePersistence.js';
import type { IVveDTO } from '../dto/IVveDTO.js';
import { DockID } from '../domain/VesselVisitExecution/ValueObjects/DockID.js';
import { VesselVisitExecutionLog } from '../domain/VesselVisitExecution/ValueObjects/VesselVisitExecutionLog.js';

export class VveMap implements Mapper<VesselVisitExecution> {
    public static toDomain(raw: any): VesselVisitExecution | null {
        if (!raw) return null;

        // map optional dockId
        let dockIdVo = undefined;
        if (raw.dockId) {
            const dockRes = DockID.create(raw.dockId);
            if (dockRes.isFailure) {
                console.error('[VveMap] Invalid dockId in persistence:', dockRes.error);
                return null;
            }
            dockIdVo = dockRes.getValue();
        }

        // map optional log
        let logVo = undefined;
        if (raw.log) {
            // raw.log.timestamp may be Date or string
            const timestamp = raw.log.timestamp instanceof Date ? raw.log.timestamp : new Date(raw.log.timestamp);
            const logRes = VesselVisitExecutionLog.createFromDate(timestamp, raw.log.notes, raw.log.userId);
            if (logRes.isFailure) {
                console.error('[VveMap] Invalid log in persistence:', logRes.error);
                return null;
            }
            logVo = logRes.getValue();
        }

        const vveResult = VesselVisitExecution.create(
            {
                vvnId: raw.vvnId,
                vesselIMO: raw.vesselIMO,
                arrivalTime: raw.arrivalTime instanceof Date ? raw.arrivalTime : new Date(raw.arrivalTime),
                userId: raw.userId,
                status: raw.status,
                dockId: dockIdVo,
                log: logVo
            },
            raw.domainId ? new UniqueEntityID(raw.domainId) : undefined
        );

        if (vveResult.isFailure) {
            console.error('[VveMap] Failed to create VesselVisitExecution:', vveResult.error);
            return null;
        }
        return vveResult.getValue();
    }

    public static toPersistence(vve: VesselVisitExecution): IVvePersistence {
        return {
            domainId: vve.id.toString(),
            vvnId: vve.vvnId,
            vesselIMO: vve.vesselIMO,
            arrivalTime: vve.arrivalTime,
            userId: vve.userId,
            status: vve.status,
            dockId: vve.dockId ? vve.dockId.value : undefined,
            log: vve.log ? { timestamp: new Date(vve.log.timestamp), userId: vve.log.userId, notes: vve.log.notes } : undefined
        } as IVvePersistence;
    }

    public static toDTO(vve: VesselVisitExecution): IVveDTO {
        return {
            vveId: vve.id.toString(),
            vvnId: vve.vvnId,
            vesselIMO: vve.vesselIMO,
            arrivalTime: vve.arrivalTime,
            userId: vve.userId,
            status: vve.status,
            dockId: vve.dockId ? vve.dockId.value : undefined,
            log: vve.log ? { timestamp: new Date(vve.log.timestamp), userId: vve.log.userId, notes: vve.log.notes } : undefined
        };
    }

    public static toDomainFromDTO(dto: IVveDTO | any): VesselVisitExecution | null {
        // map optional dockId
        let dockIdVo = undefined;
        if (dto.dockId) {
            const dockRes = DockID.create(dto.dockId);
            if (dockRes.isFailure) {
                console.error('[VveMap] Invalid dockId in DTO:', dockRes.error);
                return null;
            }
            dockIdVo = dockRes.getValue();
        }

        // map optional log
        let logVo = undefined;
        if (dto.log) {
            const timestamp = dto.log.timestamp instanceof Date ? dto.log.timestamp : new Date(dto.log.timestamp);
            const logRes = VesselVisitExecutionLog.createFromDate(timestamp, dto.log.notes, dto.log.userId);
            if (logRes.isFailure) {
                console.error('[VveMap] Invalid log in DTO:', logRes.error);
                return null;
            }
            logVo = logRes.getValue();
        }

        const vveResult = VesselVisitExecution.create(
            {
                vvnId: dto.vvnId,
                vesselIMO: dto.vesselIMO,
                arrivalTime: dto.arrivalTime instanceof Date ? dto.arrivalTime : new Date(dto.arrivalTime),
                userId: dto.userId,
                status: dto.status,
                dockId: dockIdVo,
                log: logVo
            },
            dto.vveId ? new UniqueEntityID(dto.vveId) : undefined
        );

        if (vveResult.isFailure) {
            console.error('[VveMap] Failed to create VesselVisitExecution from DTO:', vveResult.error);
            return null;
        }
        return vveResult.getValue();
    }
}