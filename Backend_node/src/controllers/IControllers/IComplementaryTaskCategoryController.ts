import type { Request, Response, NextFunction } from 'express';

/**
 * Controller interface for ComplementaryTaskCategory operations
 */
export default interface IComplementaryTaskCategoryController {
    /**
     * Creates a new ComplementaryTaskCategory
     * @param req - Express request object
     * @param res - Express response object
     * @param next - Express next function
     */
    createComplementaryTaskCategory(req: Request, res: Response, next: NextFunction): Promise<Response | void>;

    /**
     * Gets a ComplementaryTaskCategory by its ID
     * @param req - Express request object
     * @param res - Express response object
     * @param next - Express next function
     */
    getComplementaryTaskCategoryById(req: Request, res: Response, next: NextFunction): Promise<Response | void>;

    /**
     * Gets a ComplementaryTaskCategory by its name
     * @param req - Express request object
     * @param res - Express response object
     * @param next - Express next function
     */
    getComplementaryTaskCategoryByName(req: Request, res: Response, next: NextFunction): Promise<Response | void>;

    /**
     * Gets all ComplementaryTaskCategories
     * @param req - Express request object
     * @param res - Express response object
     * @param next - Express next function
     */
    getAllComplementaryTaskCategories(req: Request, res: Response, next: NextFunction): Promise<Response | void>;

    /**
     * Updates an existing ComplementaryTaskCategory
     * @param req - Express request object
     * @param res - Express response object
     * @param next - Express next function
     */
    updateComplementaryTaskCategory(req: Request, res: Response, next: NextFunction): Promise<Response | void>;

    /**
     * Deletes a ComplementaryTaskCategory by its ID
     * @param req - Express request object
     * @param res - Express response object
     * @param next - Express next function
     */
    deleteComplementaryTaskCategoryById(req: Request, res: Response, next: NextFunction): Promise<Response | void>;
}