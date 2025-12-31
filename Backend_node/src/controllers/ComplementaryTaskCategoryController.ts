import type { Request, Response, NextFunction } from 'express';
import { Service, Inject } from 'typedi';
import type IComplementaryTaskCategoryController from './IControllers/IComplementaryTaskCategoryController.js';
import type IComplementaryTaskCategoryService from '../services/IServices/IComplementaryTaskCategoryService.js';
import type { IComplementaryTaskCategoryInputDTO } from '../dto/IComplementaryTaskCategoryDTO.js';

/**
 * Controller for ComplementaryTaskCategory endpoints
 */
@Service()
export default class ComplementaryTaskCategoryController implements IComplementaryTaskCategoryController {
    constructor(
        @Inject('ComplementaryTaskCategoryService') private complementaryTaskCategoryService: IComplementaryTaskCategoryService
    ) {}

    /**
     * POST /api/complementary_task_categories
     */
    public async createComplementaryTaskCategory(req: Request, res: Response, next: NextFunction): Promise<Response | void> {
        try {
            const inputDTO = req.body as IComplementaryTaskCategoryInputDTO;
            const result = await this.complementaryTaskCategoryService.createComplementaryTaskCategory(inputDTO);
            if (result.isFailure) {
                return res.status(400).json({ error: result.error });
            }
            return res.status(201).json(result.getValue());
        } catch (e) {
            next(e);
        }
    }

    /**
     * GET /api/complementary_task_categories/:id
     */
    public async getComplementaryTaskCategoryById(req: Request, res: Response, next: NextFunction): Promise<Response | void> {
        try {
            const id = req.params.id;
            if (!id) return res.status(400).json({ error: 'ID is required' });

            const result = await this.complementaryTaskCategoryService.getComplementaryTaskCategoryById(id);
            if (result.isFailure) {
                return res.status(404).json({ error: result.error });
            }
            return res.status(200).json(result.getValue());
        } catch (e) {
            next(e);
        }
    }

    /**
     * GET /api/complementary_task_categories/name/:name
     */
    public async getComplementaryTaskCategoryByName(req: Request, res: Response, next: NextFunction): Promise<Response | void> {
        try {
            const name = req.params.name;
            if (!name) return res.status(400).json({ error: 'Name is required' });

            const result = await this.complementaryTaskCategoryService.getComplementaryTaskCategoryByName(name);
            if (result.isFailure) {
                return res.status(500).json({ error: result.error });
            }
            return res.status(200).json(result.getValue());
        } catch (e) {
            next(e);
        }
    }

    /**
     * GET /api/complementary_task_categories
     */
    public async getAllComplementaryTaskCategories(req: Request, res: Response, next: NextFunction): Promise<Response | void> {
        try {
            const result = await this.complementaryTaskCategoryService.getAllComplementaryTaskCategories();
            if (result.isFailure) {
                return res.status(500).json({ error: result.error });
            }
            // Return in format expected by frontend: { data: [...] }
            return res.status(200).json({ data: result.getValue() });
        } catch (e) {
            next(e);
        }
    }

    /**
     * PUT /api/complementary_task_categories/:id
     */
    public async updateComplementaryTaskCategory(req: Request, res: Response, next: NextFunction): Promise<Response | void> {
        try {
            const id = req.params.id;
            if (!id) return res.status(400).json({ error: 'ID is required' });

            const inputDTO = req.body as IComplementaryTaskCategoryInputDTO;
            (inputDTO as any).id = id;

            const result = await this.complementaryTaskCategoryService.updateComplementaryTaskCategory(inputDTO as any);
            if (result.isFailure) {
                return res.status(400).json({ error: result.error });
            }
            return res.status(200).json(result.getValue());
        } catch (e) {
            next(e);
        }
    }

    /**
     * DELETE /api/complementary_task_categories/:id
     */
    public async deleteComplementaryTaskCategoryById(req: Request, res: Response, next: NextFunction): Promise<Response | void> {
        try {
            const id = req.params.id;
            if (!id) return res.status(400).json({ error: 'ID is required' });

            const result = await this.complementaryTaskCategoryService.deleteComplementaryTaskCategoryById(id);
            if (result.isFailure) {
                return res.status(400).json({ error: result.error });
            }
            return res.status(200).json({ success: result.getValue(), message: 'Complementary task category deleted' });
        } catch (e) {
            next(e);
        }
    }
}
