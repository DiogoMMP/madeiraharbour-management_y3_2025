import { Service, Inject } from 'typedi';
import type IIncidentService from './IServices/IIncidentService.js';
import type IIncidentRepo from './IRepos/IIncidentRepo.js';
import type { IIncidentDTO } from '../dto/IIncidentDTO.js';
import { Result } from '../core/logic/Result.js';
import { Incident } from '../domain/Incident/Entities/Incident.js';
import { IncidentMap } from '../mappers/IncidentMap.js';
import type IVveRepo from './IRepos/IVveRepo.js';

/**
 * Service responsible for Incident business logic.
 *
 * Responsibilities:
 * - Validate incoming DTOs
 * - Create/update/delete incidents using repository layer
 * - Expose explicit filter operations for various query needs
 */
@Service()
export default class IncidentService implements IIncidentService {
  constructor(
    @Inject('IncidentRepo') private incidentRepo: IIncidentRepo,
    @Inject('VveRepo') private vveRepo: IVveRepo,
    @Inject('logger') private logger: any
  ) {}

  /**
   * Basic validation for incoming Incident DTOs.
   */
  private validateDTO(dto: IIncidentDTO): Result<void> {
    if (!dto) return Result.fail<void>('No data provided');

    if (!dto.incidentTypeId || dto.incidentTypeId.toString().trim().length === 0) {
      return Result.fail<void>('incidentTypeId is required');
    }

    if (!dto.startTime) {
      return Result.fail<void>('startTime is required');
    }

    const start = new Date(dto.startTime);
    if (isNaN(start.getTime())) {
      return Result.fail<void>('startTime must be a valid date');
    }

    if (!dto.creatorId || dto.creatorId.toString().trim().length === 0) {
      return Result.fail<void>('creatorId is required');
    }

    if (dto.duration !== undefined && dto.duration < 0) {
      return Result.fail<void>('duration cannot be below 0');
    }

    // severity is validated by domain VO when creating the entity; keep DTO checks minimal
    return Result.ok<void>();
  }

  /**
   * Creates and persists a new Incident from the provided DTO.
   */
  public async createIncident(dto: IIncidentDTO): Promise<Result<IIncidentDTO>> {
    try {
      this.logger.silly('IncidentService: createIncident called');

      const validation = this.validateDTO(dto);
      if (validation.isFailure) {
        return Result.fail<IIncidentDTO>(validation.error as string);
      }

      this.logger.debug('IncidentService: creating incident for type %s by creator %s', dto.incidentTypeId, dto.creatorId);

      const entityOrError = Incident.create(
        {
          incidentTypeId: dto.incidentTypeId,
          startTime: new Date(dto.startTime),
          endTime: dto.endTime ? new Date(dto.endTime) : undefined,
          severity: dto.severity,
          description: dto.description,
          creatorId: dto.creatorId,
          affectedVves: dto.affectedVves,
          status: dto.status
        }
      );

      if (entityOrError.isFailure) {
        this.logger.warn('IncidentService: domain validation failed: %o', entityOrError.errorValue());
        return Result.fail<IIncidentDTO>(entityOrError.errorValue());
      }

      const incidentEntity = entityOrError.getValue();

      // Persist and use the persisted domain object (returned by repo) so we include the generated domainId
      const persisted = await this.incidentRepo.save(incidentEntity);
      const incidentDTO = IncidentMap.toDTO(persisted);
      // Log fully qualified information (domain id, incidentType and creator)
      this.logger.info('IncidentService: Incident created id=%s, incidentType=%s, creator=%s', incidentDTO.id, incidentDTO.incidentTypeId, incidentDTO.creatorId);
      return Result.ok<IIncidentDTO>(incidentDTO);
    } catch (err: any) {
      this.logger.error('IncidentService.createIncident error: %o', err);
      return Result.fail<IIncidentDTO>(err.message || 'Error creating incident');
    }
  }

  /**
   * Updates an existing incident by applying DTO changes and saving.
   * incident domain id as a separate parameter and a DTO with fields to update.
   */
  public async updateIncident(id: string, dto: IIncidentDTO): Promise<Result<IIncidentDTO>> {
    try {
      this.logger.silly('IncidentService: updateIncident called for id=%s', id);

      if (!id || id.trim().length === 0) {
        return Result.fail<IIncidentDTO>('Incident id is required');
      }

      const incident = await this.incidentRepo.findByDomainId(id);
      if (!incident) {
        return Result.fail<IIncidentDTO>('Incident not found');
      }

      // Prevent changing the domain id — we ignore dto.id and always use the path/id param
      if (dto.id && dto.id !== id) {
        return Result.fail<IIncidentDTO>('Incident id in payload does not match path id');
      }

      // Prevent changing the creatorId — it must remain the same as the persisted incident
      if (dto.creatorId && dto.creatorId !== incident.creatorId.value) {
        return Result.fail<IIncidentDTO>('creatorId cannot be changed');
      }

      // Build updates object for domain apply
      const updates: any = {};
      if (dto.incidentTypeId) updates.incidentTypeId = dto.incidentTypeId;
      if (dto.startTime) updates.startTime = new Date(dto.startTime);
      if (dto.severity) updates.severity = dto.severity;
      if (dto.description) updates.description = dto.description;
      if (dto.affectedVves) updates.affectedVves = dto.affectedVves;

      if (Object.keys(updates).length > 0) {
        const applyRes = incident.applyUpdates(updates);
        if (applyRes.isFailure) {
          return Result.fail<IIncidentDTO>(applyRes.error as string);
        }
      }

      // If resolving
      if (dto.status === 'Resolved') {
        if (!dto.endTime) return Result.fail<IIncidentDTO>('endTime is required to resolve an incident');
        const res = incident.resolve(new Date(dto.endTime));
        if (res.isFailure) return Result.fail<IIncidentDTO>(res.error as string);
      }

      // Update affected VVEs
      // (already handled in applyUpdates)

      // Persist changes
      await this.incidentRepo.save(incident);
      const updated = IncidentMap.toDTO(incident);
      this.logger.info('IncidentService: Incident updated %s', updated.id);
      return Result.ok<IIncidentDTO>(updated);
    } catch (err: any) {
      this.logger.error('IncidentService.updateIncident error: %o', err);
      return Result.fail<IIncidentDTO>(err.message || 'Error updating incident');
    }
  }

  public async getIncident(incidentId: string): Promise<Result<IIncidentDTO>> {
    try {
      if (!incidentId || incidentId.trim().length === 0) {
        return Result.fail<IIncidentDTO>('Incident id is required');
      }

      const incident = await this.incidentRepo.findByDomainId(incidentId);
      if (!incident) {
        return Result.fail<IIncidentDTO>('Incident not found');
      }

      const dto = IncidentMap.toDTO(incident);
      return Result.ok<IIncidentDTO>(dto);
    } catch (err: any) {
      this.logger.error('IncidentService.getIncident error: %o', err);
      return Result.fail<IIncidentDTO>(err.message || 'Error fetching incident');
    }
  }

  public async getAllIncidents(): Promise<Result<IIncidentDTO[]>> {
    try {
      const incidents = await this.incidentRepo.findAll();
      const dtos = incidents.map(i => IncidentMap.toDTO(i));
      return Result.ok<IIncidentDTO[]>(dtos);
    } catch (err: any) {
      this.logger.error('IncidentService.getAllIncidents error: %o', err);
      return Result.fail<IIncidentDTO[]>(err.message || 'Error fetching incidents');
    }
  }

  public async getFilteredIncidents(filters: any): Promise<Result<IIncidentDTO[]>> {
    try {
      const incidents = await this.incidentRepo.findByFilters(filters);
      const dtos = incidents.map(i => IncidentMap.toDTO(i));
      return Result.ok<IIncidentDTO[]>(dtos);
    } catch (err: any) {
      this.logger.error('IncidentService.getFilteredIncidents error: %o', err);
      return Result.fail<IIncidentDTO[]>(err.message || 'Error fetching incidents by filters');
    }
  }

  /**
   * Deletes an incident by domain id.
   */
  public async deleteIncident(id: string): Promise<Result<boolean>> {
    try {
      if (!id || id.trim().length === 0) return Result.fail<boolean>('id is required');
      const existing = await this.incidentRepo.findByDomainId(id);
      if (!existing) return Result.fail<boolean>('Incident not found');
      const deleted = await this.incidentRepo.deleteById(id);
      if (!deleted) return Result.fail<boolean>('Failed to delete incident');
      return Result.ok<boolean>(true);
    } catch (err: any) {
      this.logger.error('IncidentService.deleteIncident error: %o', err);
      return Result.fail<boolean>(err.message || 'Error deleting incident');
    }
  }


  public async getIncidentsByDateRange(start: Date, end: Date): Promise<Result<IIncidentDTO[]>> {
    try {
      if (!start || !end) return Result.fail<IIncidentDTO[]>('start and end are required');
      const records = await this.incidentRepo.findByDateRange(start, end);
      const dtos = records.map(r => IncidentMap.toDTO(r));
      return Result.ok<IIncidentDTO[]>(dtos);
    } catch (err: any) {
      this.logger.error('IncidentService.getIncidentsByDateRange error: %o', err);
      return Result.fail<IIncidentDTO[]>(err.message || 'Error fetching incidents by date range');
    }
  }

  public async getIncidentsBySeverity(severity: string): Promise<Result<IIncidentDTO[]>> {
    try {
      if (!severity) return Result.fail<IIncidentDTO[]>('severity is required');
      const records = await this.incidentRepo.findBySeverity(severity);
      const dtos = records.map(r => IncidentMap.toDTO(r));
      return Result.ok<IIncidentDTO[]>(dtos);
    } catch (err: any) {
      this.logger.error('IncidentService.getIncidentsBySeverity error: %o', err);
      return Result.fail<IIncidentDTO[]>(err.message || 'Error fetching incidents by severity');
    }
  }

  public async getIncidentsByStatus(status: string): Promise<Result<IIncidentDTO[]>> {
    try {
      if (!status) return Result.fail<IIncidentDTO[]>('status is required');
      const records = await this.incidentRepo.findByStatus(status);
      const dtos = records.map(r => IncidentMap.toDTO(r));
      return Result.ok<IIncidentDTO[]>(dtos);
    } catch (err: any) {
      this.logger.error('IncidentService.getIncidentsByStatus error: %o', err);
      return Result.fail<IIncidentDTO[]>(err.message || 'Error fetching incidents by status');
    }
  }

  public async getIncidentsByType(incidentTypeId: string): Promise<Result<IIncidentDTO[]>> {
    try {
      if (!incidentTypeId) return Result.fail<IIncidentDTO[]>('incidentTypeId is required');
      const records = await this.incidentRepo.findByIncidentTypeId(incidentTypeId);
      const dtos = records.map(r => IncidentMap.toDTO(r));
      return Result.ok<IIncidentDTO[]>(dtos);
    } catch (err: any) {
      this.logger.error('IncidentService.getIncidentsByType error: %o', err);
      return Result.fail<IIncidentDTO[]>(err.message || 'Error fetching incidents by incidentTypeId');
    }
  }

  public async getIncidentsByVveId(vveId: string): Promise<Result<IIncidentDTO[]>> {
    try {
      if (!vveId) return Result.fail<IIncidentDTO[]>('vveId is required');
      const records: Incident[] = await this.incidentRepo.findByVveId(vveId);
      const dtos = records.map((r: Incident) => IncidentMap.toDTO(r));
      return Result.ok<IIncidentDTO[]>(dtos);
    } catch (err: any) {
      this.logger.error('IncidentService.getIncidentsByVveId error: %o', err);
      return Result.fail<IIncidentDTO[]>(err.message || 'Error fetching incidents by vveId');
    }
  }
}
