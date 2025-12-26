import { Router } from 'express';
import { Container } from 'typedi';
import { isAuth, authorize, Role } from '../middlewares/index.js';
import type { AuthenticatedRequest } from '../middlewares/index.js';
import ComplementaryTaskCategoryController from '../../controllers/ComplementaryTaskCategoryController.js';

const route = Router();

/**
 * @openapi
 * components:
 *   schemas:
 *     TaskDuration:
 *       type: object
 *       properties:
 *         duration:
 *           type: number
 *           example: 30
 *         unit:
 *           type: string
 *           example: minutes
 *     ComplementaryTaskCategory:
 *       type: object
 *       required: [name, description]
 *       properties:
 *         id:
 *           type: string
 *           description: Auto-generated ID (CTC###)
 *           example: CTC001
 *           readOnly: true
 *         name:
 *           type: string
 *           example: "Documentation"
 *         description:
 *           type: string
 *           example: "Tasks related to documentation and reports"
 *         duration:
 *           nullable: true
 *           $ref: '#/components/schemas/TaskDuration'
 */

export default (app: Router) => {
    app.use('/complementary_task_categories', route);

    const ctrl = Container.get(ComplementaryTaskCategoryController);

    /**
     * @openapi
     * /complementary_task_categories:
     *   get:
     *     tags:
     *       - ComplementaryTaskCategories
     *     summary: Get all Complementary Task Categories
     *     description: Returns all configured complementary task categories.
     *     security:
     *       - bearerAuth: []
     *     responses:
     *       200:
     *         description: List of all Complementary Task Categories
     *         content:
     *           application/json:
     *             schema:
     *               type: array
     *               items:
     *                 $ref: '#/components/schemas/ComplementaryTaskCategory'
     *       401:
     *         description: Unauthorized - Authentication required
     *       403:
     *         description: Forbidden - Insufficient permissions
     */
    route.get(
        '/',
        isAuth,
        authorize([Role.LogisticsOperator, Role.Admin]),
        (req, res, next) => ctrl.getAllComplementaryTaskCategories(req as AuthenticatedRequest, res, next)
    );

    /**
     * @openapi
     * /complementary_task_categories:
     *   post:
     *     tags:
     *       - ComplementaryTaskCategories
     *     summary: Create a new Complementary Task Category
     *     description: Create and store a new complementary task category. ID will be generated as CTC###.
     *     security:
     *       - bearerAuth: []
     *     requestBody:
     *       required: true
     *       content:
     *         application/json:
     *           schema:
     *             $ref: '#/components/schemas/ComplementaryTaskCategory'
     *     responses:
     *       201:
     *         description: Complementary Task Category created successfully
     *         content:
     *           application/json:
     *             schema:
     *               $ref: '#/components/schemas/ComplementaryTaskCategory'
     *       400:
     *         description: Validation failed
     *       401:
     *         description: Unauthorized
     *       403:
     *         description: Forbidden
     */
    route.post(
        '/',
        isAuth,
        authorize([Role.LogisticsOperator, Role.Admin]),
        (req, res, next) => ctrl.createComplementaryTaskCategory(req as AuthenticatedRequest, res, next)
    );

    /**
     * @openapi
     * /complementary_task_categories/{id}:
     *   get:
     *     tags:
     *       - ComplementaryTaskCategories
     *     summary: Get Complementary Task Category by ID
     *     description: Returns a single complementary task category by its ID (e.g. CTC001).
     *     security:
     *       - bearerAuth: []
     *     parameters:
     *       - in: path
     *         name: id
     *         required: true
     *         schema:
     *           type: string
     *         description: Complementary Task Category ID
     *         example: CTC001
     *     responses:
     *       200:
     *         description: The complementary task category
     *         content:
     *           application/json:
     *             schema:
     *               $ref: '#/components/schemas/ComplementaryTaskCategory'
     *       404:
     *         description: Not found
     */
    route.get(
        '/:id',
        isAuth,
        authorize([Role.LogisticsOperator, Role.Admin]),
        (req, res, next) => ctrl.getComplementaryTaskCategoryById(req as AuthenticatedRequest, res, next)
    );

    /**
     * @openapi
     * /complementary_task_categories/name/{name}:
     *   get:
     *     tags:
     *       - ComplementaryTaskCategories
     *     summary: Get Complementary Task Category by name
     *     description: Returns a single complementary task category by its exact name (case-insensitive).
     *     security:
     *       - bearerAuth: []
     *     parameters:
     *       - in: path
     *         name: name
     *         required: true
     *         schema:
     *           type: string
     *         description: Complementary Task Category name
     *         example: Documentation
     *     responses:
     *       200:
     *         description: The complementary task category or null if not found
     *         content:
     *           application/json:
     *             schema:
     *               oneOf:
     *                 - $ref: '#/components/schemas/ComplementaryTaskCategory'
     *                 - type: 'null'
     *       400:
     *         description: Bad request (missing name)
     */
    route.get(
        '/name/:name',
        isAuth,
        authorize([Role.LogisticsOperator, Role.Admin]),
        (req, res, next) => ctrl.getComplementaryTaskCategoryByName(req as AuthenticatedRequest, res, next)
    );

    /**
     * @openapi
     * /complementary_task_categories/{id}:
     *   put:
     *     tags:
     *       - ComplementaryTaskCategories
     *     summary: Update an existing Complementary Task Category
     *     description: Update fields (name, description, duration). The ID path parameter specifies which category to update.
     *     security:
     *       - bearerAuth: []
     *     parameters:
     *       - in: path
     *         name: id
     *         required: true
     *         schema:
     *           type: string
     *         description: Complementary Task Category ID
     *     requestBody:
     *       required: true
     *       content:
     *         application/json:
     *           schema:
     *             $ref: '#/components/schemas/ComplementaryTaskCategory'
     *     responses:
     *       200:
     *         description: Updated complementary task category
     *       400:
     *         description: Validation or update error
     */
    route.put(
        '/:id',
        isAuth,
        authorize([Role.LogisticsOperator, Role.Admin]),
        (req, res, next) => ctrl.updateComplementaryTaskCategory(req as AuthenticatedRequest, res, next)
    );

    /**
     * @openapi
     * /complementary_task_categories/{id}:
     *   delete:
     *     tags:
     *       - ComplementaryTaskCategories
     *     summary: Delete a Complementary Task Category by ID
     *     description: Removes a complementary task category identified by ID.
     *     security:
     *       - bearerAuth: []
     *     parameters:
     *       - in: path
     *         name: id
     *         required: true
     *         schema:
     *           type: string
     *         description: Complementary Task Category ID
     *         example: CTC001
     *     responses:
     *       200:
     *         description: Deletion successful
     *         content:
     *           application/json:
     *             schema:
     *               type: object
     *               properties:
     *                 success:
     *                   type: boolean
     *                   example: true
     *                 message:
     *                   type: string
     *                   example: "Complementary task category deleted"
     *       400:
     *         description: Deletion failed
     *       404:
     *         description: Category not found
     */
    route.delete(
        '/:id',
        isAuth,
        authorize([Role.LogisticsOperator, Role.Admin]),
        (req, res, next) => ctrl.deleteComplementaryTaskCategoryById(req as AuthenticatedRequest, res, next)
    );
};

