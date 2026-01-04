import {Mapper} from "../core/infra/Mapper.js";
import {IncidentType} from "../domain/IncidentType/Entities/IncidentType.js";
import {IncidentTypeName} from "../domain/IncidentType/ValueObjects/IncidentTypeName.js";
import {IncidentTypeDescription} from "../domain/IncidentType/ValueObjects/IncidentTypeDescription.js";
import {ParentIncidentType} from "../domain/IncidentType/ValueObjects/ParentIncidentType.js";
import {IncidentTypeID} from "../domain/IncidentType/ValueObjects/IncidentTypeID.js";
import {SeverityLevel} from "../domain/IncidentType/ValueObjects/SeverityLevel.js";
import {UniqueEntityID} from "../core/domain/UniqueEntityID.js";
import type {IIncidentTypePersistence} from "../dataschema/IIncidentTypePersistence.js";
import type {IIncidentTypeDTO} from "../dto/IIncidentTypeDTO.js";

/**
 * Mapper for IncidentType aggregate.
 * Converts between domain model, persistence model, and DTO.
 */
export class IncidentTypeMap implements Mapper<IncidentType> {
    /**
     * Converts a persistence document to a domain IncidentType.
     * @param raw - The persistence document from MongoDB.
     * @returns The IncidentType domain object or null if conversion fails.
     */
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    public static async toDomain(raw: any): Promise<IncidentType | null> {
        if (!raw) return null;

        // Name
        const nameResult = IncidentTypeName.create(raw.name);
        if ((nameResult as any).isFailure) return null;

        // Description
        const description = typeof raw.description === 'string' ? IncidentTypeDescription.create(raw.description) : raw.description;
        if (!description) return null;

        // Severity (accept string or numeric code)
        const severity = IncidentTypeMap.severityFrom(raw.severityLevel);
        if (!severity) return null;

        // Parent (optional)
        let parentVo: ParentIncidentType | undefined = undefined;
        if (raw.parentIncidentType) {
            const pidResult = IncidentTypeID.create(raw.parentIncidentType.parentIncidentTypeId);
            if (pidResult.isFailure) {
                console.error('[IncidentTypeMap] Invalid parentIncidentTypeId:', pidResult.error);
                return null;
            }
            parentVo = ParentIncidentType.create(pidResult.getValue(), raw.parentIncidentType.level);
        }

        const incidentResult = IncidentType.create(
            {
                name: nameResult.getValue(),
                description,
                parentIncidentType: parentVo,
                severityLevel: severity
            },
            raw.domainId ? new UniqueEntityID(raw.domainId) : undefined
        );

        if (incidentResult.isFailure) {
            console.error('[IncidentTypeMap] Failed to create IncidentType:', incidentResult.error);
            return null;
        }
        return incidentResult.getValue();
    }

    /**
     * Converts an IncidentType domain object to a persistence document.
     * @param incidentType - The IncidentType domain object.
     * @returns The persistence document for MongoDB.
     */
    public static toPersistence(incidentType: IncidentType): IIncidentTypePersistence {
        // When parentIncidentType is absent, persist explicit null so updates can clear the DB field.
        return {
            domainId: incidentType.id.toString(),
            name: incidentType.name.value,
            description: incidentType.description.value,
            parentIncidentType: incidentType.parentIncidentType ? {
                parentIncidentTypeId: incidentType.parentIncidentType.parentIncidentTypeId.id.toString(),
                level: incidentType.parentIncidentType.level
            } : null,
            // persist severity as string
            severityLevel: incidentType.severityLevel.value
        } as IIncidentTypePersistence;
    }

    /**
     * Converts an IncidentType domain object to a DTO for API responses.
     * @param incidentType - The IncidentType domain object.
     * @returns The DTO for the incident type.
     */
    public static toDTO(incidentType: IncidentType): IIncidentTypeDTO {
        return {
            id: incidentType.id.toString(),
            name: incidentType.name.value,
            description: incidentType.description.value,
            parentIncidentType: incidentType.parentIncidentType ? {
                parentIncidentTypeId: incidentType.parentIncidentType.parentIncidentTypeId.id.toString(),
                level: incidentType.parentIncidentType.level
            } : null,
            severityLevel: incidentType.severityLevel.value
        } as IIncidentTypeDTO;
    }

    /**
     * Converts a DTO to domain IncidentType (for creating new types from API input).
     * @param dto - The IncidentType DTO.
     * @param id - Optional existing ID.
     * @returns Result containing IncidentType or error message.
     */
    public static toDomainFromDTO(dto: IIncidentTypeDTO, id?: string): IncidentType | null {
        if (!dto) return null;

        const nameResult = IncidentTypeName.create(dto.name);
        if ((nameResult as any).isFailure) {
            console.error('[IncidentTypeMap] Failed to create name VO:', (nameResult as any).error);
            return null;
        }

        const description = IncidentTypeDescription.create(dto.description);
        if (!description) {
            console.error('[IncidentTypeMap] Failed to create description VO');
            return null;
        }

        const severity = IncidentTypeMap.severityFrom(dto.severityLevel);
        if (!severity) {
            console.error('[IncidentTypeMap] Failed to create severity VO');
            return null;
        }

        let parentVo: ParentIncidentType | undefined = undefined;
        if (dto.parentIncidentType) {
            const pidResult = IncidentTypeID.create(dto.parentIncidentType.parentIncidentTypeId);
            if (pidResult.isFailure) {
                console.error('[IncidentTypeMap] Invalid parentIncidentTypeId in DTO:', pidResult.error);
                return null;
            }
            parentVo = ParentIncidentType.create(pidResult.getValue(), dto.parentIncidentType.level);
        }

        const incidentResult = IncidentType.create(
            {
                name: nameResult.getValue(),
                description,
                parentIncidentType: parentVo,
                severityLevel: severity
            },
            id ? new UniqueEntityID(id) : undefined
        );

        if (incidentResult.isFailure) {
            console.error('[IncidentTypeMap] Failed to create IncidentType from DTO:', incidentResult.error);
            return null;
        }

        return incidentResult.getValue();
    }

    /**
     * Helper: convert persisted / DTO severity (string or numeric code) into SeverityLevel VO
     */
    private static severityFrom(value: string | number): SeverityLevel | null {
        if (typeof value === 'number') {
            const mapping: Record<number, string> = {1: 'Minor', 2: 'Major', 3: 'Critical'};
            const str = mapping[value];
            if (!str) return null;
            const sev = SeverityLevel.create(str);
            return sev.isSuccess ? sev.getValue() : null;
        }
        // treat anything else as string-like
        const sev = SeverityLevel.create(String(value));
        return sev.isSuccess ? sev.getValue() : null;
    }

    /**
     * Helper: convert domain severity string into numeric code for DTO
     */
    private static severityToCode(value: string): number {
        const mapping: Record<string, number> = {Minor: 1, Major: 2, Critical: 3};
        return mapping[value] || 0;
    }
}
