import { Mapper } from "../core/infra/Mapper.js";
import { Incident } from "../domain/Incident/Entities/Incident.js";
import type {IIncidentDTO} from "../dto/IIncidentDTO.js";
import type {IIncidentPersistence} from "../dataschema/IIncidentPersistence.js";
import { UniqueEntityID } from "../core/domain/UniqueEntityID.js";

/**
 * Mapper for Incident aggregate.
 * Converts between domain model, persistence document, and DTO shapes.
 */
export class IncidentMap extends Mapper<Incident> {

  /**
   * Convert domain incident to DTO for API responses
   */
  public static toDTO(incident: Incident): IIncidentDTO {
    return {
      id: incident.id.toString(),
      incidentTypeId: incident.incidentTypeId?.id?.toString() ?? '',
      startTime: incident.startTime ? incident.startTime.toISOString() : new Date().toISOString(),
      endTime: incident.endTime ? incident.endTime.toISOString() : undefined,
      severity: (incident.severity && (incident.severity as any).value) ? (incident.severity as any).value as 'Minor' | 'Major' | 'Critical' : 'Minor',
      description: incident.description?.value ?? '',
      creatorId: incident.creatorId?.value ?? '',
      affectedVves: incident.affectedVves ?? [],
      duration: incident.duration,
      status: incident.status as 'Active' | 'Resolved',
    };
  }

  /**
   * Convert raw persistence/DTO to domain Incident (hydrates VOs and ID)
   */
  public static toDomain(raw: any): Incident | null {
    // Support both DTO and persistence shapes: creatorId (DTO) or userId (persistence)
    const creatorId = raw.creatorId ?? raw.userId;

    // Normalize startTime (accept Date or ISO string)
    const start = raw.startTime instanceof Date ? raw.startTime : new Date(raw.startTime);
    const end = raw.endTime ? (raw.endTime instanceof Date ? raw.endTime : new Date(raw.endTime)) : undefined;

    // If mapping from persistence, raw should have a domainId; when hydrating persisted incidents
    // allow past timestamps by skipping the 'startTime cannot be before present' validation.
    const hasDomainId = !!(raw.domainId || raw.domain_id || raw.id);
    const uniqueId = new UniqueEntityID(raw.domainId ?? raw.domain_id ?? raw.id);

    const incidentOrError = Incident.create(
      {
        incidentTypeId: raw.incidentTypeId,
        startTime: start,
        endTime: end,
        severity: raw.severity,
        description: raw.description,
        creatorId: creatorId,
        affectedVves: raw.affectedVves,
        duration: raw.duration,
        status: raw.status,
      },
      uniqueId
    );

    incidentOrError.isFailure ? console.error(incidentOrError.error) : null;

    return incidentOrError.isSuccess ? incidentOrError.getValue() : null;
  }

  /**
   * Convert domain Incident to persistence document shape
   */
  public static toPersistence(incident: Incident): IIncidentPersistence {
    return {
      domainId: incident.id.toString(),
      incidentTypeId: incident.incidentTypeId?.id?.toString() ?? '',
      startTime: incident.startTime ?? new Date(),
      endTime: incident.endTime ?? undefined,
      severity: (incident.severity && (incident.severity as any).value) ? (incident.severity as any).value : 'Minor',
      description: incident.description?.value ?? '',
      userId: incident.creatorId?.value ?? '', // Map domain 'creatorId' to persistence 'userId'
      affectedVves: incident.affectedVves ?? [],
      duration: incident.duration,
      status: incident.status,
    } as IIncidentPersistence;
  }

}

