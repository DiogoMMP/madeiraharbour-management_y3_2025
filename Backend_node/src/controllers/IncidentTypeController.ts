import type { Request, Response, NextFunction } from 'express';
import { Service, Inject } from 'typedi';
import type IIncidentTypeController from './IControllers/IIncidentTypeController.js';
import type IIncidentTypeService from '../services/IServices/IIncidentTypeService.js';
import type { IIncidentTypeInputDTO } from '../dto/IIncidentTypeDTO.js';

/**
 * Controller for IncidentType endpoints
 */
@Service()
export default class IncidentTypeController implements IIncidentTypeController {
    constructor(
        @Inject('IncidentTypeService') private incidentTypeService: IIncidentTypeService
    ) {}

    /**
     * POST /api/incident_types
     * Body: { name, description, parentIncidentType: { parentIncidentTypeId }, severityLevel }
     */
    public async createIncidentType(req: Request, res: Response, next: NextFunction): Promise<Response | void> {
        try {
            const inputDTO = req.body as IIncidentTypeInputDTO;
            const result = await this.incidentTypeService.createIncidentType(inputDTO);
            if (result.isFailure) {
                return res.status(400).json({ error: result.error });
            }
            return res.status(201).json(result.getValue());
        } catch (e) {
            next(e);
        }
    }

    /**
     * GET /api/incident_types/:id
     */
    public async getIncidentTypeById(req: Request, res: Response, next: NextFunction): Promise<Response | void> {
        try {
            const id = req.params.id;
            if (!id) return res.status(400).json({ error: 'ID is required' });

            const result = await this.incidentTypeService.getIncidentTypeById(id);
            if (result.isFailure) {
                return res.status(404).json({ error: result.error });
            }
            return res.status(200).json(result.getValue());
        } catch (e) {
            next(e);
        }
    }

    /**
     * GET /api/incident_types/parent/:parentId
     */
    public async getIncidentTypesByParent(req: Request, res: Response, next: NextFunction): Promise<Response | void> {
        try {
            const parentId = req.params.parentId;
            if (!parentId) return res.status(400).json({ error: 'parentIncidentTypeId is required' });

            const result = await this.incidentTypeService.getIncidentTypesByParent(parentId);
            if (result.isFailure) {
                return res.status(500).json({ error: result.error });
            }
            return res.status(200).json(result.getValue());
        } catch (e) {
            next(e);
        }
    }

    /**
     * GET /api/incident_types
     */
    public async getAllIncidentTypes(req: Request, res: Response, next: NextFunction): Promise<Response | void> {
        try {
            const result = await this.incidentTypeService.getAllIncidentTypes();
            if (result.isFailure) {
                return res.status(500).json({ error: result.error });
            }
            return res.status(200).json(result.getValue());
        } catch (e) {
            next(e);
        }
    }

    /**
     * PUT /api/incident_types/:id
     * Body: { name, description, parentIncidentType: { parentIncidentTypeId }, severityLevel }
     */
    public async updateIncidentType(req: Request, res: Response, next: NextFunction): Promise<Response | void> {
        try {
            const id = req.params.id;
            if (!id) return res.status(400).json({ error: 'ID is required' });

            const inputDTO = req.body as IIncidentTypeInputDTO;
            // Inject id into DTO for service to use
            (inputDTO as any).id = id;

            const result = await this.incidentTypeService.updateIncidentType(inputDTO);
            if (result.isFailure) {
                return res.status(400).json({ error: result.error });
            }
            return res.status(200).json(result.getValue());
        } catch (e) {
            next(e);
        }
    }

    /**
     * DELETE /api/incident_types/:id?cascade=true
     * Query param cascade: if true, deletes the incident type and all its descendants
     */
    public async deleteIncidentTypeById(req: Request, res: Response, next: NextFunction): Promise<Response | void> {
        try {
            const id = req.params.id;
            if (!id) return res.status(400).json({ error: 'ID is required' });

            const cascade = req.query.cascade === 'true';

            const result = await this.incidentTypeService.deleteIncidentTypeById(id, cascade);
            if (result.isFailure) {
                return res.status(400).json({ error: result.error });
            }

            if (cascade) {
                // Return count of deleted items
                return res.status(200).json({
                    success: true,
                    deletedCount: result.getValue(),
                    message: `Successfully deleted ${result.getValue()} incident type(s) in cascade`
                });
            } else {
                // Return boolean success
                return res.status(200).json({
                    success: result.getValue(),
                    message: 'Incident type deleted successfully'
                });
            }
        } catch (e) {
            next(e);
        }
    }
}
