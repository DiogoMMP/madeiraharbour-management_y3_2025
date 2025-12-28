import type {Request, Response, NextFunction} from 'express';
import { Inject, Service } from 'typedi';
import type IIncidentController from './IControllers/IIncidentController.js';
import type IIncidentService from '../services/IServices/IIncidentService.js';
import type { IIncidentDTO } from '../dto/IIncidentDTO.js';

/**
 * Controller for Incident endpoints.
 *
 * Responsibilities:
 * - Receive HTTP requests for incidents, perform light validation and authentication checks
 * - Delegate business logic to the IncidentService
 * - Map service results to HTTP responses and status codes
 */
@Service()
export default class IncidentController implements IIncidentController {
  constructor(
    @Inject('IncidentService') private incidentService: IIncidentService,
    @Inject('logger') private logger: any
  ) {}

  /**
   * POST /api/incidents
   * Create a new incident. Derives creatorId from the authenticated request when possible.
   */
  public async createIncident(req: Request, res: Response, next: NextFunction): Promise<Response | void> {
    try {
      this.logger.info('IncidentController: createIncident called');

      // Extract creatorId from authenticated user (support multiple token shapes)
      const authenticatedReq = req as any;
      const creatorId = authenticatedReq.currentUser?.id || authenticatedReq.token?.userId || authenticatedReq.user?.id || req.body.creatorId || req.body.userId;

      if (!creatorId) {
        this.logger.warn('IncidentController: Missing creatorId in request');
        return res.status(401).json({ error: 'Authentication required: creatorId not found' });
      }

      // Don't allow clients to supply an id when creating a new incident
      if (req.body.id) {
        this.logger.warn('IncidentController: createIncident payload contains id which is not allowed');
        return res.status(400).json({ error: 'id must not be provided when creating an incident' });
      }

      // Basic validation
      if (!req.body.incidentTypeId || (typeof req.body.incidentTypeId === 'string' && req.body.incidentTypeId.trim().length === 0)) {
        return res.status(400).json({ error: 'incidentTypeId is required' });
      }

      if (!req.body.startTime) {
        return res.status(400).json({ error: 'startTime is required' });
      }

      // Build DTO for service - ensure creatorId is present
      const input: IIncidentDTO = {
        id: '',
        incidentTypeId: req.body.incidentTypeId,
        startTime: (typeof req.body.startTime === 'string') ? req.body.startTime : new Date(req.body.startTime).toISOString(),
        endTime: req.body.endTime ? (typeof req.body.endTime === 'string' ? req.body.endTime : new Date(req.body.endTime).toISOString()) : undefined,
        severity: req.body.severity || 'Minor',
        description: req.body.description || '',
        creatorId: creatorId,
        affectedVves: Array.isArray(req.body.affectedVves) ? req.body.affectedVves : (req.body.affectedVves ? [req.body.affectedVves] : []),
        duration: req.body.duration,
        status: req.body.status || 'Active'
      } as IIncidentDTO;

      this.logger.debug('IncidentController: createIncident input %o', { incidentTypeId: input.incidentTypeId, creatorId: input.creatorId });

      const incidentOrError = await this.incidentService.createIncident(input);
      if (incidentOrError.isFailure) {
        this.logger.warn('IncidentController: createIncident failed: %o', incidentOrError.errorValue());
        return res.status(400).json({ error: incidentOrError.errorValue() });
      }

      const incidentDTO = incidentOrError.getValue();
      this.logger.info('IncidentController: Incident created with id %s', incidentDTO.id);
      return res.status(201).json({ message: 'Incident created', data: incidentDTO });
    } catch (e) {
      this.logger.error('IncidentController: Unexpected error in createIncident: %o', e);
      return next(e);
    }
  }

  /**
   * PUT /api/incidents/:id
   * Update an existing incident by id and DTO
   */
  public async updateIncident(req: Request, res: Response, next: NextFunction): Promise<Response | void> {
    try {
      this.logger.info('IncidentController: updateIncident called');

      const authenticatedReq = req as any;
      const creatorId = authenticatedReq.currentUser?.id || authenticatedReq.token?.userId || authenticatedReq.user?.id || req.body.creatorId || req.body.userId;

      if (!creatorId) {
        this.logger.warn('IncidentController: Missing creatorId in update request');
        return res.status(401).json({ error: 'Authentication required: creatorId not found' });
      }

      const idParam = req.params.id || req.body.id;
      if (!idParam) {
        return res.status(400).json({ error: 'Incident id is required for update' });
      }

      // Build DTO for service from body (id is passed separately)
      const input: IIncidentDTO = {
        id: '', // id is provided separately via path param
        incidentTypeId: req.body.incidentTypeId,
        startTime: (typeof req.body.startTime === 'string') ? req.body.startTime : (req.body.startTime ? new Date(req.body.startTime).toISOString() : ''),
        endTime: req.body.endTime ? (typeof req.body.endTime === 'string' ? req.body.endTime : new Date(req.body.endTime).toISOString()) : undefined,
        severity: req.body.severity || 'Minor',
        description: req.body.description || '',
        // Do not include creatorId on update payload — service prevents changing creatorId and will reject mismatches
        creatorId: undefined as any,
        affectedVves: Array.isArray(req.body.affectedVves) ? req.body.affectedVves : (req.body.affectedVves ? [req.body.affectedVves] : []),
        duration: req.body.duration,
        status: req.body.status || 'Active'
      } as IIncidentDTO;

      this.logger.debug('IncidentController: updateIncident input %o', { id: idParam, creatorId: input.creatorId });

      const incidentOrError = await this.incidentService.updateIncident(idParam, input);
      if (incidentOrError.isFailure) {
        this.logger.warn('IncidentController: updateIncident failed: %o', incidentOrError.errorValue());
        return res.status(400).json({ error: incidentOrError.errorValue() });
      }

      const incidentDTO = incidentOrError.getValue();
      this.logger.info('IncidentController: Incident updated %s', incidentDTO.id);
      return res.status(200).json({ message: 'Incident updated', data: incidentDTO });
    } catch (e) {
      this.logger.error('IncidentController: Unexpected error in updateIncident: %o', e);
      return next(e);
    }
  }

  /**
   * GET /api/incidents/:id
   * Returns a single incident by its domain id
   */
  public async getIncidentById(req: Request, res: Response, next: NextFunction): Promise<Response | void> {
    try {
      const id = req.params.id;
      if (!id) {
        return res.status(400).json({ error: 'Incident id is required' });
      }

      this.logger.debug('IncidentController: Fetching incident by id %s', id);
      const result = await this.incidentService.getIncident(id);
      if(result.isFailure) {
        this.logger.warn('IncidentController: Incident not found %s', id);
        return res.status(404).json({ error: result.errorValue() });
      }

      return res.status(200).json(result.getValue());
    } catch (e) {
      this.logger.error('IncidentController: Error fetching incident by id: %o', e);
      return next(e);
    }
  }

  /**
   * GET /api/incidents
   * Returns all incidents (paginated/filters are supported via dedicated endpoints)
   */
  public async getAllIncidents(req: Request, res: Response, next: NextFunction): Promise<Response | void> {
    try {
      this.logger.debug('IncidentController: Fetching all incidents');
      const result = await this.incidentService.getAllIncidents();
      if (result.isFailure) {
        this.logger.error('IncidentController: Error fetching all incidents: %o', result.errorValue());
        return res.status(500).json({ error: result.errorValue() });
      }

      const incidents = result.getValue();
      this.logger.info('IncidentController: Retrieved %d incidents', incidents.length);
      return res.status(200).json({ count: incidents.length, data: incidents });
    } catch (e) {
      this.logger.error('IncidentController: Unexpected error fetching all incidents: %o', e);
      return next(e);
    }
  }

  /**
   * GET /api/incidents/filtered
   * Generic filter endpoint (keeps backward compatibility) — prefers explicit filter endpoints.
   */
  public async getFilteredIncidents(req: Request, res: Response, next: NextFunction): Promise<Response | void> {
    try {
      this.logger.debug('IncidentController: getFilteredIncidents called with query %o', req.query);

      const parseDate = (v: any) => {
        if (!v) return undefined;
        const d = new Date(v as string);
        return isNaN(d.getTime()) ? undefined : d.toISOString();
      };

      const filters = {
        status: req.query.status as string | undefined,
        severity: req.query.severity as string | undefined,
        start: parseDate(req.query.start),
        end: parseDate(req.query.end),
        vesselId: req.query.vesselId as string | undefined,
        vveId: req.query.vveId as string | undefined,
        vvnId: req.query.vvnId as string | undefined,
        incidentTypeId: req.query.incidentTypeId as string | undefined
      };

      const result = await this.incidentService.getFilteredIncidents(filters);
      if(result.isFailure) {
        this.logger.warn('IncidentController: getFilteredIncidents failed: %o', result.errorValue());
        return res.status(400).json({ error: result.errorValue() });
      }

      return res.status(200).json(result.getValue());
    } catch (e) {
      this.logger.error('IncidentController: Error in getFilteredIncidents: %o', e);
      return next(e);
    }
  }


  /**
   * GET /api/incidents/vve?vveId=...
   * Returns incidents affecting the provided VVE domain id
   */
  public async getByVve(req: Request, res: Response, next: NextFunction): Promise<Response | void> {
    try {
      const vveId = req.query.vveId as string | undefined;
      if (!vveId) return res.status(400).json({ error: 'vveId query param is required' });
      const result = await this.incidentService.getIncidentsByVveId(vveId);
      if (result.isFailure) return res.status(400).json({ error: result.errorValue() });
      return res.status(200).json(result.getValue());
    } catch (e) {
      this.logger.error('IncidentController: getByVve error: %o', e);
      return next(e);
    }
  }

  /**
   * GET /api/incidents/date-range?start=...&end=...
   * Returns incidents with startTime inside the provided date range
   */
  public async getByDateRange(req: Request, res: Response, next: NextFunction): Promise<Response | void> {
    try {
      const start = req.query.start as string | undefined;
      const end = req.query.end as string | undefined;
      if (!start || !end) return res.status(400).json({ error: 'start and end query params are required' });
      const s = new Date(start);
      const e = new Date(end);
      const result = await this.incidentService.getIncidentsByDateRange(s, e);
      if (result.isFailure) return res.status(400).json({ error: result.errorValue() });
      return res.status(200).json(result.getValue());
    } catch (e) {
      this.logger.error('IncidentController: getByDateRange error: %o', e);
      return next(e);
    }
  }

  /**
   * GET /api/incidents/severity?severity=Minor|Major|Critical
   * Returns incidents with the given severity
   */
  public async getBySeverity(req: Request, res: Response, next: NextFunction): Promise<Response | void> {
    try {
      const severity = req.query.severity as string | undefined;
      if (!severity) return res.status(400).json({ error: 'severity query param is required' });
      const result = await this.incidentService.getIncidentsBySeverity(severity);
      if (result.isFailure) return res.status(400).json({ error: result.errorValue() });
      return res.status(200).json(result.getValue());
    } catch (e) {
      this.logger.error('IncidentController: getBySeverity error: %o', e);
      return next(e);
    }
  }

  /**
   * GET /api/incidents/status?status=Active|Resolved
   * Returns incidents with the given status
   */
  public async getByStatus(req: Request, res: Response, next: NextFunction): Promise<Response | void> {
    try {
      const status = req.query.status as string | undefined;
      if (!status) return res.status(400).json({ error: 'status query param is required' });
      const result = await this.incidentService.getIncidentsByStatus(status);
      if (result.isFailure) return res.status(400).json({ error: result.errorValue() });
      return res.status(200).json(result.getValue());
    } catch (e) {
      this.logger.error('IncidentController: getByStatus error: %o', e);
      return next(e);
    }
  }

  /**
   * GET /api/incidents/type?incidentTypeId=...
   * Returns incidents of the given incident type
   */
  public async getByType(req: Request, res: Response, next: NextFunction): Promise<Response | void> {
    try {
      const typeId = req.query.incidentTypeId as string | undefined;
      if (!typeId) return res.status(400).json({ error: 'incidentTypeId query param is required' });
      const result = await this.incidentService.getIncidentsByType(typeId);
      if (result.isFailure) return res.status(400).json({ error: result.errorValue() });
      return res.status(200).json(result.getValue());
    } catch (e) {
      this.logger.error('IncidentController: getByType error: %o', e);
      return next(e);
    }
  }

  /**
   * DELETE /api/incidents/:id
   * Deletes an incident by domain id
   */
  public async deleteIncident(req: Request, res: Response, next: NextFunction): Promise<Response | void> {
    try {
      const id = req.params.id;
      if (!id) {
        return res.status(400).json({ error: 'Incident id is required' });
      }

      this.logger.debug('IncidentController: Deleting incident %s', id);
      const result = await this.incidentService.deleteIncident(id);
      if (result.isFailure) {
        this.logger.warn('IncidentController: deleteIncident failed for %s: %o', id, result.errorValue());
        const errAny = result.error as any;
        const msg = (typeof errAny === 'string') ? errAny : String(errAny);
        if (msg.toLowerCase().includes('not found')) return res.status(404).json({ error: msg });
        return res.status(400).json({ error: msg });
      }

      this.logger.info('IncidentController: Incident deleted %s', id);
      return res.status(200).json({ message: 'Incident deleted' });
    } catch (e) {
      this.logger.error('IncidentController: Error deleting incident: %o', e);
      return next(e);
    }
  }
}
