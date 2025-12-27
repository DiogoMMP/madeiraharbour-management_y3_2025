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
            console.log('[VVNController] getAllVVNs called');
            const result = await this.vvnService.getAllVVNs();
            console.log('[VVNController] Service result:', result.isSuccess ? 'SUCCESS' : 'FAILURE');

            if (result.isFailure) {
                console.log('[VVNController] Returning 500 error:', result.error);
                return res.status(500).json({error: result.error});
            }

            const vvns = result.getValue();
            console.log('[VVNController] Returning', vvns.length, 'VVNs');
            return res.status(200).json(vvns);
        } catch (e) {
            console.error('[VVNController] Exception:', e);
            next(e);
        }
    }

    /**
     * GET /api/vvns/approved
     * Gets all approved VVNs from the main backend API.
     */
    public async getApprovedVVNs(req: Request, res: Response, next: NextFunction): Promise<Response | void> {
        try {
            const result = await this.vvnService.getApprovedVVNs();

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
            console.log('[VVNController] getVVNsWithoutOperationPlan called');
            const result = await this.vvnService.getVVNsWithoutOperationPlan();
            console.log('[VVNController] Service result:', result.isSuccess ? 'SUCCESS' : 'FAILURE');

            if (result.isFailure) {
                console.log('[VVNController] Returning 500 error:', result.error);
                return res.status(500).json({error: result.error});
            }

            const vvnIds = result.getValue();
            console.log('[VVNController] Returning', vvnIds.length, 'VVN IDs');
            return res.status(200).json({
                vvnIds: vvnIds
            });
        } catch (e) {
            console.error('[VVNController] Exception:', e);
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
     * POST /api/vvns/regenerate-plans
     * Body: { day: number, month: number, year: number, author: string, algorithm: string, dockId?: string, craneIds?: string[], staffIds?: string[] }
     * Regenerates all Operation Plans for a specific day (US 4.1.5).
     * WARNING: This will DELETE all existing plans for that day and create new ones.
     * Automatically fetches all VVNs for the specified day.
     */
    public async regeneratePlansForDay(req: Request, res: Response, next: NextFunction): Promise<Response | void> {
        try {
            const {day, month, year, author, algorithm, dockId, craneIds, staffIds} = req.body;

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

            // Optional validations
            if (dockId !== undefined && (typeof dockId !== 'string' || dockId.trim().length === 0)) {
                return res.status(400).json({error: 'dockId must be a non-empty string if provided'});
            }

            if (craneIds !== undefined && !Array.isArray(craneIds)) {
                return res.status(400).json({error: 'craneIds must be an array if provided'});
            }

            if (staffIds !== undefined && !Array.isArray(staffIds)) {
                return res.status(400).json({error: 'staffIds must be an array if provided'});
            }

            const result = await this.vvnService.regeneratePlansForDay(
                {day, month, year},
                author,
                algorithm,
                dockId,
                craneIds,
                staffIds
            );

            if (result.isFailure) {
                return res.status(500).json({error: result.error});
            }

            return res.status(200).json({
                message: 'Plans regenerated successfully',
                day,
                month,
                year,
                regeneratedPlans: result.getValue()
            });
        } catch (e) {
            next(e);
        }
    }
}
