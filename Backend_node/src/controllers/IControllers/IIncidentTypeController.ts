import type { Request, Response, NextFunction } from 'express';

/**
 * Controller interface for IncidentType operations
 */
export default interface IIncidentTypeController {
    /**
     * Creates a new IncidentType
     * @param req - Express request object
     * @param res - Express response object
     * @param next - Express next function
     */
    createIncidentType(req: Request, res: Response, next: NextFunction): Promise<Response | void>;

    /**
     * Gets an IncidentType by its ID
     * @param req - Express request object
     * @param res - Express response object
     * @param next - Express next function
     */
    getIncidentTypeById(req: Request, res: Response, next: NextFunction): Promise<Response | void>;

    /**
     * Gets IncidentTypes by their parent type
     * @param req - Express request object
     * @param res - Express response object
     * @param next - Express next function
     */
    getIncidentTypesByParent(req: Request, res: Response, next: NextFunction): Promise<Response | void>;

    /**
     * Gets all IncidentTypes
     * @param req - Express request object
     * @param res - Express response object
     * @param next - Express next function
     */
    getAllIncidentTypes(req: Request, res: Response, next: NextFunction): Promise<Response | void>;

    /**
     * Updates an existing IncidentType
     * @param req - Express request object
     * @param res - Express response object
     * @param next - Express next function
     */
    updateIncidentType(req: Request, res: Response, next: NextFunction): Promise<Response | void>;

    /**
     * Deletes an IncidentType by its ID
     * @param req - Express request object
     * @param res - Express response object
     * @param next - Express next function
     */
    deleteIncidentTypeById(req: Request, res: Response, next: NextFunction): Promise<Response | void>;
}