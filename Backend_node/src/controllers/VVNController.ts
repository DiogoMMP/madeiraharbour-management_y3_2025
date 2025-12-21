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
}

