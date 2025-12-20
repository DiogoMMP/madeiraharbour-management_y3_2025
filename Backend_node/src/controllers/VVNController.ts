import { Service, Inject } from 'typedi';
import type { Request, Response, NextFunction } from 'express';
import type IVVNController from './IControllers/IVVNController.js';
import type IVVNService from '../services/IServices/IVVNService.js';

/**
 * Controller implementation for VVN (Vessel Visit Notification) endpoints.
 */
@Service()
export default class VVNController implements IVVNController {
    constructor(
        @Inject('VVNService') private vvnService: IVVNService
    ) {
    }

    /**
     * GET /api/vvns
     * Gets all VVNs from the main backend API.
     */
    public async getAllVVNs(req: Request, res: Response, next: NextFunction): Promise<Response | void> {
        try {
            const result = await this.vvnService.getAllVVNs();

            if (result.isFailure) {
                return res.status(500).json({error: result.error});
            }

            return res.status(200).json(result.getValue());
        } catch (e) {
            next(e);
        }
    }

    /**
     * GET /api/vvns/day?day=17&month=12&year=2025
     * Gets VVNs for a specific day.
     */
    public async getVVNsByDay(req: Request, res: Response, next: NextFunction): Promise<Response | void> {
        try {
            const day = parseInt(req.query.day as string);
            const month = parseInt(req.query.month as string);
            const year = parseInt(req.query.year as string);

            if (isNaN(day) || isNaN(month) || isNaN(year)) {
                return res.status(400).json({error: 'day, month, and year query parameters are required and must be numbers'});
            }

            if (day < 1 || day > 31 || month < 1 || month > 12 || year < 1900) {
                return res.status(400).json({error: 'Invalid date values'});
            }

            const result = await this.vvnService.getVVNsByDay(day, month, year);

            if (result.isFailure) {
                return res.status(500).json({error: result.error});
            }

            return res.status(200).json(result.getValue());
        } catch (e) {
            next(e);
        }
    }

    /**
     * GET /api/vvns/without-plan
     * Gets all VVN IDs that do NOT have an Operation Plan.
     */
    public async getVVNsWithoutOperationPlan(req: Request, res: Response, next: NextFunction): Promise<Response | void> {
        try {
            const result = await this.vvnService.getVVNsWithoutOperationPlan();

            if (result.isFailure) {
                return res.status(500).json({error: result.error});
            }

            return res.status(200).json({
                vvnIds: result.getValue()
            });
        } catch (e) {
            next(e);
        }
    }

    /**
     * GET /api/vvns/without-plan/day?day=17&month=12&year=2025
     * Gets VVN IDs that do NOT have an Operation Plan for a specific day.
     */
    public async getVVNsWithoutOperationPlanByDay(req: Request, res: Response, next: NextFunction): Promise<Response | void> {
        try {
            const day = parseInt(req.query.day as string);
            const month = parseInt(req.query.month as string);
            const year = parseInt(req.query.year as string);

            if (isNaN(day) || isNaN(month) || isNaN(year)) {
                return res.status(400).json({error: 'day, month, and year query parameters are required and must be numbers'});
            }

            if (day < 1 || day > 31 || month < 1 || month > 12 || year < 1900) {
                return res.status(400).json({error: 'Invalid date values'});
            }

            const result = await this.vvnService.getVVNsWithoutOperationPlanByDay(day, month, year);

            if (result.isFailure) {
                return res.status(500).json({error: result.error});
            }

            return res.status(200).json({
                day,
                month,
                year,
                vvnIds: result.getValue()
            });
        } catch (e) {
            next(e);
        }
    }

    /**
     * POST /api/operationplans/regenerate
     * Body: { day: number, month: number, year: number, author: string, algorithm: string, cargoManifests: ICargoManifestDTO[] }
     * Regenerates all Operation Plans for a specific day (US 4.1.5).
     * WARNING: This will DELETE all existing plans for that day and create new ones.
     */
    public async regeneratePlansForDay(req: Request, res: Response, next: NextFunction): Promise<Response | void> {
        try {
            const {day, month, year, author, algorithm, cargoManifests} = req.body;

            // Validation
            if (typeof day !== 'number' || typeof month !== 'number' || typeof year !== 'number') {
                return res.status(400).json({error: 'day, month, and year must be numbers'});
            }

            if (day < 1 || day > 31 || month < 1 || month > 12 || year < 1900) {
                return res.status(400).json({error: 'Invalid date values'});
            }

            if (!author || typeof author !== 'string' || author.trim().length === 0) {
                return res.status(400).json({error: 'author is required and must be a non-empty string'});
            }

            if (!algorithm || typeof algorithm !== 'string' || algorithm.trim().length === 0) {
                return res.status(400).json({error: 'algorithm is required and must be a non-empty string'});
            }

            if (!Array.isArray(cargoManifests) || cargoManifests.length === 0) {
                return res.status(400).json({error: 'cargoManifests must be a non-empty array'});
            }

            const svc: any = this.vvnService;
            const result = await svc.regeneratePlansForDay(
                {day, month, year},
                author,
                algorithm,
                cargoManifests
            );

            if (result.isFailure) {
                return res.status(500).json({error: result.error});
            }

            return res.status(200).json({
                message: 'Plans regenerated successfully',
                regeneratedPlans: result.getValue()
            });
        } catch (e) {
            next(e);
        }
    }
}

