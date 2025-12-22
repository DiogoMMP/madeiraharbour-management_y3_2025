import { Router } from 'express';
import { Container } from 'typedi';
import { isAuth, authorize, Role } from '../middlewares/index.js';
import type { AuthenticatedRequest } from '../middlewares/index.js';
import IncidentTypeController from '../../controllers/IncidentTypeController.js';

const route = Router();

/**
 * @openapi
 * components:
 *   schemas:
 *     ParentIncidentRef:
 *       type: object
 *       required: [parentIncidentTypeId]
 *       properties:
 *         parentIncidentTypeId:
 *           type: string
 *           example: T-INC001
 *           description: ID of the parent incident type
 *         level:
 *           type: integer
 *           example: 1
 *           description: Hierarchical level (calculated automatically based on parent's level)
 *           readOnly: true
 *     IncidentType:
 *       type: object
 *       required: [name, severityLevel]
 *       properties:
 *         id:
 *           type: string
 *           description: Auto-generated ID (T-INC###)
 *           example: T-INC001
 *           readOnly: true
 *         name:
 *           type: string
 *           example: "Container damage"
 *         description:
 *           type: string
 *           example: "Minor damage to container side"
 *         parentIncidentType:
 *           nullable: true
 *           allOf:
 *             - $ref: '#/components/schemas/ParentIncidentRef'
 *           description: Parent incident type reference (null if this is a root type)
 *         severityLevel:
 *           type: string
 *           example: "Minor"
 */

export default (app: Router) => {
    app.use('/incident_types', route);

    const ctrl = Container.get(IncidentTypeController);

    /**
     * @openapi
     * /incident_types:
     *   get:
     *     tags:
     *       - IncidentTypes
     *     summary: Get all Incident Types
     *     description: Returns all configured incident types.
     *     security:
     *       - bearerAuth: []
     *     responses:
     *       200:
     *         description: List of all Incident Types
     *         content:
     *           application/json:
     *             schema:
     *               type: array
     *               items:
     *                 $ref: '#/components/schemas/IncidentType'
     *       401:
     *         description: Unauthorized - Authentication required
     *       403:
     *         description: Forbidden - Insufficient permissions
     */
    route.get(
        '/',
        isAuth,
        authorize([Role.LogisticsOperator, Role.Admin]),
        (req, res, next) => ctrl.getAllIncidentTypes(req as AuthenticatedRequest, res, next)
    );

    /**
     * @openapi
     * /incident_types:
     *   post:
     *     tags:
     *       - IncidentTypes
     *     summary: Create a new Incident Type
     *     description: Create and store a new incident type. ID will be generated as T-INC###.
     *     security:
     *       - bearerAuth: []
     *     requestBody:
     *       required: true
     *       content:
     *         application/json:
     *           schema:
     *             type: object
     *             required: [name, severityLevel]
     *             properties:
     *               name:
     *                 type: string
     *               description:
     *                 type: string
     *               parentIncidentType:
     *                 $ref: '#/components/schemas/ParentIncidentRef'
     *                 nullable: true
     *               severityLevel:
     *                 type: string
     *           examples:
     *             withParent:
     *               summary: With parent reference
     *               value:
     *                 name: "Container structural damage"
     *                 description: "Structural damage to container frame"
     *                 severityLevel: "Critical"
     *                 parentIncidentType:
     *                   parentIncidentTypeId: "T-INC001"
     *             withoutParent:
     *               summary: Root incident type (no parent)
     *               value:
     *                 name: "Container damage"
     *                 description: "General container damage category"
     *                 severityLevel: "Minor"
     *                 parentIncidentType: null
     *     responses:
     *       201:
     *         description: Incident type created successfully
     *         content:
     *           application/json:
     *             schema:
     *               $ref: '#/components/schemas/IncidentType'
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
        (req, res, next) => ctrl.createIncidentType(req as AuthenticatedRequest, res, next)
    );

    /**
     * @openapi
     * /incident_types/{id}:
     *   get:
     *     tags:
     *       - IncidentTypes
     *     summary: Get Incident Type by ID
     *     description: Returns a single incident type by its ID (e.g. T-INC001).
     *     security:
     *       - bearerAuth: []
     *     parameters:
     *       - in: path
     *         name: id
     *         required: true
     *         schema:
     *           type: string
     *         description: Incident Type ID
     *         example: T-INC001
     *     responses:
     *       200:
     *         description: The incident type
     *         content:
     *           application/json:
     *             schema:
     *               $ref: '#/components/schemas/IncidentType'
     *       404:
     *         description: Not found
     */
    route.get(
        '/:id',
        isAuth,
        authorize([Role.LogisticsOperator, Role.Admin]),
        (req, res, next) => ctrl.getIncidentTypeById(req as AuthenticatedRequest, res, next)
    );

    /**
     * @openapi
     * /incident_types/parent/{parentId}:
     *   get:
     *     tags:
     *       - IncidentTypes
     *     summary: Get Incident Types by Parent ID
     *     description: Returns all incident types that have the specified parent incident type.
     *     security:
     *       - bearerAuth: []
     *     parameters:
     *       - in: path
     *         name: parentId
     *         required: true
     *         schema:
     *           type: string
     *         description: Parent Incident Type ID (e.g. T-INC001)
     *     responses:
     *       200:
     *         description: List of incident types for the parent
     *         content:
     *           application/json:
     *             schema:
     *               type: array
     *               items:
     *                 $ref: '#/components/schemas/IncidentType'
     */
    route.get(
        '/parent/:parentId',
        isAuth,
        authorize([Role.LogisticsOperator, Role.Admin]),
        (req, res, next) => ctrl.getIncidentTypesByParent(req as AuthenticatedRequest, res, next)
    );

    /**
     * @openapi
     * /incident_types/{id}:
     *   put:
     *     tags:
     *       - IncidentTypes
     *     summary: Update an existing Incident Type
     *     description: Update fields (name, description, parent, severity). The ID path parameter specifies which incident type to update.
     *     security:
     *       - bearerAuth: []
     *     parameters:
     *       - in: path
     *         name: id
     *         required: true
     *         schema:
     *           type: string
     *         description: Incident Type ID
     *     requestBody:
     *       required: true
     *       content:
     *         application/json:
     *           schema:
     *             $ref: '#/components/schemas/IncidentType'
     *     responses:
     *       200:
     *         description: Updated incident type
     *       400:
     *         description: Validation or update error
     */
    route.put(
        '/:id',
        isAuth,
        authorize([Role.LogisticsOperator, Role.Admin]),
        (req, res, next) => ctrl.updateIncidentType(req as AuthenticatedRequest, res, next)
    );

    /**
     * @openapi
     * /incident_types/{id}:
     *   delete:
     *     tags:
     *       - IncidentTypes
     *     summary: Delete an Incident Type by ID
     *     description: |
     *       Removes an incident type identified by ID.
     *
     *       **Cascade Deletion:**
     *       - Without `cascade`: Deletes only the incident type if it has no children. Returns error if children exist.
     *       - With `cascade=true`: Recursively deletes the incident type and ALL its descendants (children, grandchildren, etc.)
     *
     *       **Example hierarchy:**
     *       ```
     *       T-INC001 (Container damage)
     *         ├─ T-INC002 (Structural damage)
     *         │   └─ T-INC003 (Door failure)
     *         └─ T-INC004 (Surface damage)
     *       ```
     *
     *       `DELETE /incident_types/T-INC001?cascade=true` → Deletes 4 items (T-INC001, T-INC002, T-INC003, T-INC004)
     *
     *       `DELETE /incident_types/T-INC001` → Returns error (has children)
     *
     *       `DELETE /incident_types/T-INC003` → Deletes only T-INC003 (leaf node, no children)
     *     security:
     *       - bearerAuth: []
     *     parameters:
     *       - in: path
     *         name: id
     *         required: true
     *         schema:
     *           type: string
     *         description: Incident Type ID
     *         example: T-INC001
     *       - in: query
     *         name: cascade
     *         required: false
     *         schema:
     *           type: boolean
     *           default: false
     *         description: If true, recursively deletes all descendant incident types
     *         example: true
     *     responses:
     *       200:
     *         description: Deletion successful
     *         content:
     *           application/json:
     *             schema:
     *               oneOf:
     *                 - type: object
     *                   properties:
     *                     success:
     *                       type: boolean
     *                       example: true
     *                     message:
     *                       type: string
     *                       example: "Incident type deleted successfully"
     *                   description: Response when cascade=false
     *                 - type: object
     *                   properties:
     *                     success:
     *                       type: boolean
     *                       example: true
     *                     deletedCount:
     *                       type: integer
     *                       example: 4
     *                     message:
     *                       type: string
     *                       example: "Successfully deleted 4 incident type(s) in cascade"
     *                   description: Response when cascade=true
     *       400:
     *         description: Deletion failed (e.g., node has children and cascade=false)
     *         content:
     *           application/json:
     *             schema:
     *               type: object
     *               properties:
     *                 error:
     *                   type: string
     *                   example: "Cannot delete IncidentType T-INC001: it has 2 child(ren). Use cascade=true to delete all descendants."
     *       404:
     *         description: Incident type not found
     */
    route.delete(
        '/:id',
        isAuth,
        authorize([Role.LogisticsOperator, Role.Admin]),
        (req, res, next) => ctrl.deleteIncidentTypeById(req as AuthenticatedRequest, res, next)
    );
};

