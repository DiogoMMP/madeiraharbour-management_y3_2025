import { Mapper } from '../core/infra/Mapper.js';
import { VesselVisitExecution } from '../domain/VesselVisitExecution/Entities/VesselVisitExecution.js';
import { UniqueEntityID } from '../core/domain/UniqueEntityID.js';
import type { IVvePersistence } from '../dataschema/IVvePersistence.js';
import type { IVveDTO } from '../dto/IVveDTO.js';
import { DockID } from '../domain/VesselVisitExecution/ValueObjects/DockID.js';
import { VesselVisitExecutionLog } from '../domain/VesselVisitExecution/ValueObjects/VesselVisitExecutionLog.js';
import { DateTimeWindow } from '../domain/VesselVisitExecution/ValueObjects/DateTimeWindow.js';
import { OperationVVE, OperationVVEStatus } from '../domain/VesselVisitExecution/ValueObjects/OperationVVE.js';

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

        // map optional log (persistence stores log as an array; domain model keeps a single latest log VO)
        let logVo = undefined;
        if (raw.log && Array.isArray(raw.log) && raw.log.length > 0) {
            // take the latest entry (last in array)
            const last = raw.log[raw.log.length - 1];
            const timestamp = last.timestamp instanceof Date ? last.timestamp : new Date(last.timestamp);
            // normalize notes: pass null when empty/whitespace to avoid VO validation errors
            let noteVal: string | null | undefined = last.notes;
            if (typeof noteVal === 'string') {
                noteVal = noteVal.trim();
                if (noteVal.length === 0) noteVal = null;
            }
            const logRes = VesselVisitExecutionLog.createFromDate(timestamp, noteVal, last.userId);
            if (logRes.isFailure) {
                console.error('[VveMap] Invalid log in persistence (latest):', logRes.error);
                return null;
            }
            logVo = logRes.getValue();
        }

        // map optional operations
        let operationsVo = undefined;
        if (raw.operations && Array.isArray(raw.operations)) {
            operationsVo = [];
            for (const opRaw of raw.operations) {
                try {
                    // support both shapes: { startISO, endISO } or { timeWindow: { startISO,endISO } }
                    const startVal = opRaw.startISO ?? (opRaw.timeWindow && opRaw.timeWindow.startISO);
                    const endVal = opRaw.endISO ?? (opRaw.timeWindow && opRaw.timeWindow.endISO);
                    const start = startVal instanceof Date ? startVal : new Date(startVal);
                    const end = endVal instanceof Date ? endVal : new Date(endVal);
                    const dtRes = DateTimeWindow.createFromDate(start, end);
                    if (dtRes.isFailure) {
                        console.error('[VveMap] Invalid operation time window in persistence:', dtRes.error);
                        return null;
                    }
                    const status = (opRaw.status ?? '').toString();
                    const statusEnum: OperationVVEStatus = (OperationVVEStatus as any)[status as any] ?? OperationVVEStatus.Started;
                    const opRes = OperationVVE.create({
                        imo: opRaw.imo,
                        operationType: opRaw.operationType,
                        dockId: opRaw.dockId,
                        timeWindow: dtRes.getValue(),
                        status: statusEnum,
                        assignedResourceId: opRaw.assignedResourceId,
                        assignedStaffId: opRaw.assignedStaffId
                    });
                    if (opRes.isFailure) {
                        console.error('[VveMap] Invalid operation VVE in persistence:', opRes.error);
                        return null;
                    }
                    operationsVo.push(opRes.getValue());
                } catch (err) {
                    console.error('[VveMap] Error mapping operation persistence:', err);
                    return null;
                }
            }
        }

        const vveResult = VesselVisitExecution.create(
            {
                vvnId: raw.vvnId,
                vesselIMO: raw.vesselIMO,
                arrivalTime: raw.arrivalTime instanceof Date ? raw.arrivalTime : new Date(raw.arrivalTime),
                userId: raw.userId,
                status: raw.status,
                dockId: dockIdVo,
                log: logVo,
                operations: operationsVo
            },
            raw.domainId ? new UniqueEntityID(raw.domainId) : undefined
        );

        if (vveResult.isFailure) {
            console.error('[VveMap] Failed to create VesselVisitExecution:', vveResult.error);
            return null;
        }

        const vve = vveResult.getValue();
        // attach raw log history from persistence to the domain instance for DTO output
        if (raw.log && Array.isArray(raw.log) && raw.log.length > 0) {
            try {
                (vve as any).logHistory = raw.log.map((l: any) => ({
                    timestamp: l.timestamp instanceof Date ? l.timestamp : new Date(l.timestamp),
                    userId: l.userId,
                    notes: l.notes,
                    dockId: l.dockId,
                    operations: l.operations
                }));
            } catch (e) {
                // ignore if mapping fails; domain still valid with latest log
            }
        }

        return vve;
    }

    public static toPersistence(vve: VesselVisitExecution): IVvePersistence {
        // map operations if present on vve (best-effort - check for a property)
        let opsPersist: any = undefined;
        // @ts-ignore
        if (vve.operations && Array.isArray((vve as any).operations)) {
            opsPersist = (vve as any).operations.map((op: any) => ({
                imo: op.imo,
                operationType: op.operationType,
                dockId: op.dockId,
                // support op.timeWindow or plain op.startISO
                startISO: op.timeWindow?.startISO ? new Date(op.timeWindow.startISO) : (op.startISO ? new Date(op.startISO) : undefined),
                endISO: op.timeWindow?.endISO ? new Date(op.timeWindow.endISO) : (op.endISO ? new Date(op.endISO) : undefined),
                assignedResourceId: op.assignedResourceId,
                assignedStaffId: op.assignedStaffId,
                status: op.status
            }));
        }

        return {
            domainId: vve.id.toString(),
            vvnId: vve.vvnId,
            vesselIMO: vve.vesselIMO,
            arrivalTime: vve.arrivalTime,
            userId: vve.userId,
            status: vve.status,
            dockId: vve.dockId ? vve.dockId.value : undefined,
            // Persist domain.log as an array (single latest entry) to keep log history in DB
            log: vve.log ? [{ timestamp: new Date(vve.log.timestamp), userId: vve.log.userId, notes: vve.log.notes, dockId: vve.dockId ? vve.dockId.value : undefined }] : undefined,
            operations: opsPersist
        } as IVvePersistence;
    }

    public static toDTO(vve: VesselVisitExecution): IVveDTO {
        let opsDto: any = undefined;
        // @ts-ignore
        if (vve.operations && Array.isArray((vve as any).operations)) {
            // @ts-ignore
            opsDto = (vve as any).operations.map((op: any) => ({
                imo: op.imo,
                operationType: op.operationType,
                dockId: op.dockId,
                startISO: op.timeWindow?.startISO ? new Date(op.timeWindow.startISO) : (op.startISO ? new Date(op.startISO) : undefined),
                endISO: op.timeWindow?.endISO ? new Date(op.timeWindow.endISO) : (op.endISO ? new Date(op.endISO) : undefined),
                assignedResourceId: op.assignedResourceId,
                assignedStaffId: op.assignedStaffId,
                status: op.status
            }));
        }

        // Build full log DTO array from domain or attached logHistory (preserve history)
        let logPersist: any = undefined;
        if ((vve as any).logHistory && Array.isArray((vve as any).logHistory)) {
            logPersist = (vve as any).logHistory.map((l: any) => ({
                timestamp: l.timestamp instanceof Date ? l.timestamp : new Date(l.timestamp),
                userId: l.userId,
                notes: l.notes,
                dockId: l.dockId,
                operations: l.operations
            }));
        } else if (vve.log && Array.isArray((vve as any).log)) {
            logPersist = (vve as any).log.map((l: any) => ({
                timestamp: l.timestamp instanceof Date ? l.timestamp : new Date(l.timestamp),
                userId: l.userId,
                notes: l.notes,
                dockId: l.dockId,
                operations: l.operations
            }));
        }

        return {
            vveId: vve.id.toString(),
            vvnId: vve.vvnId,
            vesselIMO: vve.vesselIMO,
            arrivalTime: vve.arrivalTime,
            userId: vve.userId,
            status: vve.status,
            dockId: vve.dockId ? vve.dockId.value : undefined,
            log: logPersist ?? (vve.log ? [{ timestamp: new Date(vve.log.timestamp), userId: vve.log.userId, notes: vve.log.notes, dockId: vve.dockId ? vve.dockId.value : undefined }] : undefined),
            operations: opsDto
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
            // dto.log may be an array (history) or a single object; pick the last entry as the latest
            const logEntry = Array.isArray(dto.log) ? dto.log[dto.log.length - 1] : dto.log;
            const timestamp = logEntry.timestamp instanceof Date ? logEntry.timestamp : new Date(logEntry.timestamp);
            // normalize notes: pass null when empty/whitespace to avoid VO validation errors
            let noteVal: string | null | undefined = logEntry.notes;
            if (typeof noteVal === 'string') {
                noteVal = noteVal.trim();
                if (noteVal.length === 0) noteVal = null;
            }
            const logRes = VesselVisitExecutionLog.createFromDate(timestamp, noteVal, logEntry.userId);
            if (logRes.isFailure) {
                console.error('[VveMap] Invalid log in DTO:', logRes.error);
                return null;
            }
            logVo = logRes.getValue();
        }

        // map operations from DTO if present
        let operationsVo = undefined;
        if (dto.operations && Array.isArray(dto.operations)) {
            operationsVo = [];
            for (const opDto of dto.operations) {
                const startVal = opDto.startISO ?? (opDto.timeWindow && opDto.timeWindow.startISO);
                const endVal = opDto.endISO ?? (opDto.timeWindow && opDto.timeWindow.endISO);
                const start = startVal instanceof Date ? startVal : new Date(startVal);
                const end = endVal instanceof Date ? endVal : new Date(endVal);
                 const dtRes = DateTimeWindow.createFromDate(start, end);
                 if (dtRes.isFailure) {
                     console.error('[VveMap] Invalid operation time window in DTO:', dtRes.error);
                     return null;
                 }
                 const status = (opDto.status ?? '').toString();
                 const statusEnum: OperationVVEStatus = (OperationVVEStatus as any)[status as any] ?? OperationVVEStatus.Started;
                 const opRes = OperationVVE.create({
                     imo: opDto.imo,
                     operationType: opDto.operationType,
                     dockId: opDto.dockId,
                     timeWindow: dtRes.getValue(),
                     status: statusEnum,
                     assignedResourceId: opDto.assignedResourceId,
                     assignedStaffId: opDto.assignedStaffId
                 });
                 if (opRes.isFailure) {
                     console.error('[VveMap] Invalid operation VVE in DTO:', opRes.error);
                     return null;
                 }
                 operationsVo.push(opRes.getValue());
             }
         }

        const vveResult = VesselVisitExecution.create(
            {
                vvnId: dto.vvnId,
                vesselIMO: dto.vesselIMO,
                arrivalTime: dto.arrivalTime instanceof Date ? dto.arrivalTime : new Date(dto.arrivalTime),
                userId: dto.userId,
                status: dto.status,
                dockId: dockIdVo,
                log: logVo,
                operations: operationsVo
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
