import type { Request, Response, NextFunction } from 'express';

export default interface IVveController {
    /**
     * POST /api/vessel-visit-executions
     * Creates a new VesselVisitExecution
     */
    createVve(req: Request, res: Response, next: NextFunction): Promise<Response | void>;

    /**
     * GET /api/vessel-visit-executions/:id
     * Gets a VesselVisitExecution by ID
     */
    getVveById(req: Request, res: Response, next: NextFunction): Promise<Response | void>;

    /**
     * GET /api/vessel-visit-executions
     * Gets all VesselVisitExecutions
     */
    getAllVves(req: Request, res: Response, next: NextFunction): Promise<Response | void>;

    /**
     * GET /api/vessel-visit-executions/filter/date-range
     * Gets VesselVisitExecutions filtered by date range
     */
    getVvesByDateRange(req: Request, res: Response, next: NextFunction): Promise<Response | void>;

    /**
     * GET /api/vessel-visit-executions/by-vvn/:vvnId
     * Gets all VesselVisitExecutions for a specific VVN
     */
    getVvesByVvnId(req: Request, res: Response, next: NextFunction): Promise<Response | void>;

    /**
     * PUT /api/vessel-visit-executions/:id/complete
     * Marks a VVE as completed
     */
    completeVve(req: Request, res: Response, next: NextFunction): Promise<Response | void>;

    /**
     * PATCH /api/vessel-visit-executions/:vveId/berth-info
     * Updates the berth information for a specific VesselVisitExecution
     */
    updateBerthInfo(req: Request, res: Response, next: NextFunction): Promise<Response | void>;

    updateOperations(req: Request, res: Response, next: NextFunction): Promise<Response | void>;
}