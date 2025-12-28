import { Mapper } from '../core/infra/Mapper.js';
import { VesselVisitExecution } from '../domain/VesselVisitExecution/VesselVisitExecution.js';
import { UniqueEntityID } from '../core/domain/UniqueEntityID.js';
import type { IVvePersistence } from '../dataschema/IVvePersistence.js';
import type { IVveDTO } from '../dto/IVveDTO.js';

export class VveMap implements Mapper<VesselVisitExecution> {
    public static toDomain(raw: any): VesselVisitExecution | null {
        if (!raw) return null;

        const vveResult = VesselVisitExecution.create(
            {
                vvnId: raw.vvnId,
                vesselIMO: raw.vesselIMO,
                arrivalTime: raw.arrivalTime instanceof Date ? raw.arrivalTime : new Date(raw.arrivalTime),
                userId: raw.userId,
                status: raw.status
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
            status: vve.status
        } as IVvePersistence;
    }

    public static toDTO(vve: VesselVisitExecution): IVveDTO {
        return {
            vveId: vve.id.toString(),
            vvnId: vve.vvnId,
            vesselIMO: vve.vesselIMO,
            arrivalTime: vve.arrivalTime,
            userId: vve.userId,
            status: vve.status
        };
    }

    public static toDomainFromDTO(dto: IVveDTO | any): VesselVisitExecution | null {
        const vveResult = VesselVisitExecution.create(
            {
                vvnId: dto.vvnId,
                vesselIMO: dto.vesselIMO,
                arrivalTime: dto.arrivalTime instanceof Date ? dto.arrivalTime : new Date(dto.arrivalTime),
                userId: dto.userId,
                status: dto.status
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