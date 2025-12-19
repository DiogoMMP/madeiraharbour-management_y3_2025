import {Router} from 'express';
import {Container} from 'typedi';
import {isAuth, authorize, Role} from '../middlewares/index.js';
import type {AuthenticatedRequest} from '../middlewares/index.js';
import OperationPlanController from '../../controllers/OperationPlanController.js';

const route = Router();

/**
 * @openapi
 * components:
 *   schemas:
 *     DateVO:
 *       type: object
 *       required: [day, month, year]
 *       properties:
 *         day:
 *           type: integer
 *           example: 19
 *         month:
 *           type: integer
 *           example: 12
 *         year:
 *           type: integer
 *           example: 2025
 *     Dock:
 *       type: object
 *       required: [dockId]
 *       properties:
 *         dockId:
 *           type: string
 *           example: dock-1
 *     Resource:
 *       type: object
 *       required: [resourceId, dockId]
 *       properties:
 *         resourceId:
 *           type: string
 *           example: crane-1
 *         dockId:
 *           type: string
 *           example: dock-1
 *         assignedStaffId:
 *           type: string
 *           nullable: true
 *           example: staff-1
 *     Staff:
 *       type: object
 *       required: [staffId, dockId]
 *       properties:
 *         staffId:
 *           type: string
 *           example: staff-1
 *         dockId:
 *           type: string
 *           example: dock-1
 *         assignedResourceId:
 *           type: string
 *           nullable: true
 *           example: crane-1
 *     TimeWindow:
 *       type: object
 *       required: [startHour, endHour]
 *       properties:
 *         startHour:
 *           type: integer
 *           example: 8
 *         endHour:
 *           type: integer
 *           example: 12
 *     Operation:
 *       type: object
 *       required: [imo, operationType, dockId, timeWindow, assignedResourceId, assignedStaffId]
 *       properties:
 *         imo:
 *           type: string
 *           example: "1234567"
 *         operationType:
 *           type: string
 *           example: "Preparing"
 *         dockId:
 *           type: string
 *           example: dock-1
 *         timeWindow:
 *           $ref: '#/components/schemas/TimeWindow'
 *         assignedResourceId:
 *           type: string
 *         assignedStaffId:
 *           type: string
 *     OperationPlan:
 *       type: object
 *       required: [imo, day, author, algorithm, docks, resources, staff, operations, createdAt]
 *       properties:
 *         id:
 *           type: string
 *         groupId:
 *           type: string
 *         imo:
 *           type: string
 *         day:
 *           $ref: '#/components/schemas/DateVO'
 *         author:
 *           type: string
 *         algorithm:
 *           type: string
 *           enum: [Bruteforce, Heuristic, Genetic]
 *         docks:
 *           type: array
 *           items:
 *             $ref: '#/components/schemas/Dock'
 *         resources:
 *           type: array
 *           items:
 *             $ref: '#/components/schemas/Resource'
 *         staff:
 *           type: array
 *           items:
 *             $ref: '#/components/schemas/Staff'
 *         operations:
 *           type: array
 *           items:
 *             $ref: '#/components/schemas/Operation'
 *         createdAt:
 *           $ref: '#/components/schemas/DateVO'
 */

export default (app: Router) => {
    app.use('/operationplans', route);

    const ctrl = Container.get(OperationPlanController);

    /**
     * @openapi
     * /operationplans:
     *   get:
     *     tags:
     *       - OperationPlans
     *     summary: Get all Operation Plans
     *     description: Returns all stored operation plans.
     *     security:
     *       - bearerAuth: []
     *     responses:
     *       200:
     *         description: List of all Operation Plans
     *         content:
     *           application/json:
     *             schema:
     *               type: array
     *               items:
     *                 type: object
     *                 properties:
     *                   id:
     *                     type: string
     *                     example: "OP-1"
     *                   day:
     *                     type: object
     *                   author:
     *                     type: string
     *                   algorithm:
     *                     type: string
     *                   docks:
     *                     type: array
     *                   resources:
     *                     type: array
     *                   staff:
     *                     type: array
     *                   operations:
     *                     type: array
     *                   createdAt:
     *                     type: object
     *       401:
     *         description: Unauthorized - Authentication required
     *       403:
     *         description: Forbidden - Insufficient permissions
     */
    route.get(
        '/',
        isAuth,
        authorize([Role.LogisticsOperator, Role.Admin]),
        (req, res, next) => ctrl.getAllOperationPlans(req as AuthenticatedRequest, res, next)
    );


    /**
     * @openapi
     * /operationplans/day:
     *   get:
     *     tags:
     *       - OperationPlans
     *     summary: Get Operation Plans for a specific day (US 4.1.5)
     *     description: Returns all operation plans scheduled for a specific day
     *     security:
     *       - bearerAuth: []
     *     parameters:
     *       - name: day
     *         in: query
     *         required: true
     *         schema:
     *           type: integer
     *           minimum: 1
     *           maximum: 31
     *         example: 17
     *       - name: month
     *         in: query
     *         required: true
     *         schema:
     *           type: integer
     *           minimum: 1
     *           maximum: 12
     *         example: 12
     *       - name: year
     *         in: query
     *         required: true
     *         schema:
     *           type: integer
     *           minimum: 2025
     *         example: 2025
     *     responses:
     *       200:
     *         description: Operation plans for the specified day
     *       400:
     *         description: Invalid date parameters
     *       401:
     *         description: Unauthorized
     *       403:
     *         description: Forbidden
     */
    route.get(
        '/day',
        isAuth,
        authorize([Role.LogisticsOperator, Role.Admin]),
        (req, res, next) => ctrl.getOperationPlansByDay(req as AuthenticatedRequest, res, next)
    );

    /**
     * @openapi
     * /operationplans/date-range:
     *   get:
     *     tags:
     *       - OperationPlans
     *     summary: Get Operation Plans within a date range (US 4.1.3)
     *     description: |
     *       Returns all operation plans whose `day` falls within the specified date range (inclusive).
     *       If only `startDate` is provided, returns plans for that single day.
     *     security:
     *       - bearerAuth: []
     *     parameters:
     *       - name: startDate
     *         in: query
     *         required: true
     *         description: Start date in ISO format (YYYY-MM-DD)
     *         schema:
     *           type: string
     *           format: date
     *         example: 2025-12-17
     *       - name: endDate
     *         in: query
     *         required: false
     *         description: End date in ISO format (YYYY-MM-DD). If omitted, only `startDate` is used.
     *         schema:
     *           type: string
     *           format: date
     *         example: 2025-12-20
     *     responses:
     *       200:
     *         description: Operation plans within the specified date range
     *         content:
     *           application/json:
     *             schema:
     *               type: array
     *               items:
     *                 type: object
     *       400:
     *         description: Invalid date parameters
     *       401:
     *         description: Unauthorized
     *       403:
     *         description: Forbidden
     */
    route.get(
        '/date-range',
        isAuth,
        authorize([Role.LogisticsOperator, Role.Admin]),
        (req, res, next) => ctrl.getOperationPlansByDateRange(req as AuthenticatedRequest, res, next)
    );

    /**
     * @openapi
     * /operationplans/vvn/{imo}:
     *   get:
     *     tags:
     *       - OperationPlans
     *     summary: Get Operation Plans by VVN IMO (US 4.1.3)
     *     description: |
     *       Returns all operation plans associated with a given Vessel Visit Notification IMO number.
     *     security:
     *       - bearerAuth: []
     *     parameters:
     *       - in: path
     *         name: imo
     *         required: true
     *         schema:
     *           type: string
     *           pattern: '^[0-9]{7}$'
     *         description: Vessel IMO number (7 digits)
     *         example: "1234567"
     *     responses:
     *       200:
     *         description: Operation plans associated with the given IMO
     *         content:
     *           application/json:
     *             schema:
     *               type: array
     *               items:
     *                 type: object
     *       400:
     *         description: Invalid IMO format
     *       401:
     *         description: Unauthorized
     *       403:
     *         description: Forbidden
     */
    route.get(
        '/vvn/:imo',
        isAuth,
        authorize([Role.LogisticsOperator, Role.Admin]),
        (req, res, next) => ctrl.getOperationPlansByVvnImo(req as AuthenticatedRequest, res, next)
    );

    /**
     * @openapi
     * /operationplans/vvn/{imo}/date-range:
     *   get:
     *     tags:
     *       - OperationPlans
     *     summary: Get Operation Plans by VVN IMO within a date range (US 4.1.3)
     *     description: |
     *       Returns all operation plans associated with a given VVN IMO number whose `day` falls within
     *       the specified date range (inclusive).
     *     security:
     *       - bearerAuth: []
     *     parameters:
     *       - in: path
     *         name: imo
     *         required: true
     *         schema:
     *           type: string
     *           pattern: '^[0-9]{7}$'
     *         description: Vessel IMO number (7 digits)
     *         example: "1234567"
     *       - name: startDate
     *         in: query
     *         required: true
     *         description: Start date in ISO format (YYYY-MM-DD)
     *         schema:
     *           type: string
     *           format: date
     *         example: 2025-12-17
     *       - name: endDate
     *         in: query
     *         required: false
     *         description: End date in ISO format (YYYY-MM-DD). If omitted, only `startDate` is used.
     *         schema:
     *           type: string
     *           format: date
     *         example: 2025-12-20
     *     responses:
     *       200:
     *         description: Operation plans for the given IMO within the date range
     *         content:
     *           application/json:
     *             schema:
     *               type: array
     *               items:
     *                 type: object
     *       400:
     *         description: Invalid parameters (IMO or dates)
     *       401:
     *         description: Unauthorized
     *       403:
     *         description: Forbidden
     */
    route.get(
        '/vvn/:imo/date-range',
        isAuth,
        authorize([Role.LogisticsOperator, Role.Admin]),
        (req, res, next) => ctrl.getOperationPlansByDateAndVvnImo(req as AuthenticatedRequest, res, next)
    );

    /**
     * @openapi
     * /operationplans/{id}:
     *   get:
     *     tags:
     *       - OperationPlans
     *     summary: Get an Operation Plan by ID
     *     description: Returns a specific operation plan by its ID (e.g., OP-2025-00001)
     *     security:
     *       - bearerAuth: []
     *     parameters:
     *       - in: path
     *         name: id
     *         required: true
     *         schema:
     *           type: string
     *         description: The Operation Plan ID (e.g., "OP-1")
     *         example: "OP-1"
     *     responses:
     *       200:
     *         description: The Operation Plan
     *         content:
     *           application/json:
     *             schema:
     *               type: object
     *               properties:
     *                 id:
     *                   type: string
     *                   example: "OP-1"
     *                 day:
     *                   type: object
     *                 author:
     *                   type: string
     *                 algorithm:
     *                   type: string
     *                 docks:
     *                   type: array
     *                 resources:
     *                   type: array
     *                 staff:
     *                   type: array
     *                 operations:
     *                   type: array
     *                 createdAt:
     *                   type: object
     *       404:
     *         description: Operation Plan not found
     *         content:
     *           application/json:
     *             schema:
     *               type: object
     *               properties:
     *                 error:
     *                   type: string
     *                   example: "OperationPlan not found with id=OP-999"
     *       401:
     *         description: Unauthorized - Authentication required
     *       403:
     *         description: Forbidden - Insufficient permissions
     */
    route.get(
        '/:id',
        isAuth,
        authorize([Role.LogisticsOperator, Role.Admin]),
        (req, res, next) => ctrl.getOperationPlanById(req as AuthenticatedRequest, res, next)
    );

    /**
     * @openapi
     * /operationplans/create/group:
     *   post:
     *     tags:
     *       - OperationPlans
     *     summary: Create and store a batch of Operation Plans (grouped)
     *     description: |
     *       Stores one or more pre-generated operation plans in a single request. All plans saved in this call
     *       will receive the same generated groupId (e.g. GP-1).
     *       The request MUST be a JSON array of OperationPlan objects.
     *     security:
     *       - bearerAuth: []
     *     requestBody:
     *       required: true
     *       content:
     *         application/json:
     *           schema:
     *             type: array
     *             items:
     *               $ref: '#/components/schemas/OperationPlan'
     *           example:
     *             - imo: "1234567"
     *               day:
     *                 day: 19
     *                 month: 12
     *                 year: 2025
     *               author: "user-123"
     *               algorithm: "Heuristic"
     *               docks:
     *                 - dockId: "dock-1"
     *                 - dockId: "dock-2"
     *               resources:
     *                 - resourceId: "crane-1"
     *                   dockId: "dock-1"
     *                   assignedStaffId: "staff-1"
     *                 - resourceId: "crane-2"
     *                   dockId: "dock-2"
     *                   assignedStaffId: "staff-2"
     *               staff:
     *                 - staffId: "staff-1"
     *                   dockId: "dock-1"
     *                   assignedResourceId: "crane-1"
     *                 - staffId: "staff-2"
     *                   dockId: "dock-2"
     *                   assignedResourceId: "crane-2"
     *               operations:
     *                 - imo: "1234567"
     *                   operationType: "Preparing"
     *                   dockId: "dock-1"
     *                   timeWindow:
     *                     startHour: 8
     *                     endHour: 12
     *                   assignedResourceId: "crane-1"
     *                   assignedStaffId: "staff-1"
     *                 - imo: "7654321"
     *                   operationType: "Unloading"
     *                   dockId: "dock-2"
     *                   timeWindow:
     *                     startHour: 13
     *                     endHour: 17
     *                   assignedResourceId: "crane-2"
     *                   assignedStaffId: "staff-2"
     *               createdAt:
     *                 day: 19
     *                 month: 12
     *                 year: 2025
     *     responses:
     *       201:
     *         description: Plans created successfully and grouped
     *         content:
     *           application/json:
     *             schema:
     *               type: object
     *               properties:
     *                 groupId:
     *                   type: string
     *                   description: Generated group identifier (e.g. GP-1)
     *                 created:
     *                   type: array
     *                   items:
     *                     $ref: '#/components/schemas/OperationPlan'
     *             example:
     *               groupId: "GP-1"
     *               created:
     *                 - id: "OP-2025-00001"
     *                   groupId: "GP-1"
     *                   imo: "1234567"
     *                   day:
     *                     day: 19
     *                     month: 12
     *                     year: 2025
     *                   author: "user-123"
     *                   algorithm: "Heuristic"
     *                   docks:
     *                     - dockId: "dock-1"
     *                     - dockId: "dock-2"
     *                   resources:
     *                     - resourceId: "crane-1"
     *                       dockId: "dock-1"
     *                       assignedStaffId: "staff-1"
     *                     - resourceId: "crane-2"
     *                       dockId: "dock-2"
     *                       assignedStaffId: "staff-2"
     *                   staff:
     *                     - staffId: "staff-1"
     *                       dockId: "dock-1"
     *                       assignedResourceId: "crane-1"
     *                     - staffId: "staff-2"
     *                       dockId: "dock-2"
     *                       assignedResourceId: "crane-2"
     *                   operations:
     *                     - imo: "1234567"
     *                       operationType: "Preparing"
     *                       dockId: "dock-1"
     *                       timeWindow:
     *                         startHour: 8
     *                         endHour: 12
     *                       assignedResourceId: "crane-1"
     *                       assignedStaffId: "staff-1"
     *                     - imo: "7654321"
     *                       operationType: "Unloading"
     *                       dockId: "dock-2"
     *                       timeWindow:
     *                         startHour: 13
     *                         endHour: 17
     *                       assignedResourceId: "crane-2"
     *                       assignedStaffId: "staff-2"
     *                   createdAt:
     *                     day: 19
     *                     month: 12
     *                     year: 2025
     *       400:
     *         description: Validation failed for one or more plans
     *         content:
     *           application/json:
     *             schema:
     *               type: object
     *               properties:
     *                 error:
     *                   type: string
     */
    route.post(
        '/create/group',
        isAuth,
        authorize([Role.LogisticsOperator, Role.Admin]),
        (req, res, next) => ctrl.createOperationPlans(req as AuthenticatedRequest, res, next)
    );

  /**
   * @openapi
   * /operationplans:
   *   post:
   *     tags:
   *       - OperationPlans
   *     summary: Create and store a single Operation Plan
   *     requestBody:
   *       required: true
   *       content:
   *         application/json:
   *           schema:
   *             $ref: '#/components/schemas/OperationPlan'
   *           example:
   *             imo: "1234567"
   *             day:
   *               day: 19
   *               month: 12
   *               year: 2025
   *             author: "user-123"
   *             algorithm: "Heuristic"
   *             docks:
   *               - dockId: "dock-1"
   *               - dockId: "dock-2"
   *             resources:
   *               - resourceId: "crane-1"
   *                 dockId: "dock-1"
   *                 assignedStaffId: "staff-1"
   *               - resourceId: "crane-2"
   *                 dockId: "dock-2"
   *                 assignedStaffId: "staff-2"
   *             staff:
   *               - staffId: "staff-1"
   *                 dockId: "dock-1"
   *                 assignedResourceId: "crane-1"
   *               - staffId: "staff-2"
   *                 dockId: "dock-2"
   *                 assignedResourceId: "crane-2"
   *             operations:
   *               - imo: "1234567"
   *                 operationType: "Preparing"
   *                 dockId: "dock-1"
   *                 timeWindow:
   *                   startHour: 8
   *                   endHour: 12
   *                 assignedResourceId: "crane-1"
   *                 assignedStaffId: "staff-1"
   *               - imo: "7654321"
   *                 operationType: "Unloading"
   *                 dockId: "dock-2"
   *                 timeWindow:
   *                   startHour: 13
   *                   endHour: 17
   *                 assignedResourceId: "crane-2"
   *                 assignedStaffId: "staff-2"
   *             createdAt:
   *               day: 19
   *               month: 12
   *               year: 2025
   *     responses:
   *       201:
   *         description: Operation Plan stored successfully
   *         content:
   *           application/json:
   *             schema:
   *               type: object
   *               properties:
   *                 id:
   *                   type: string
   *                   description: Auto-generated incremental ID
   *                   example: "OP-1"
   *                 day:
   *                   type: object
   *                   properties:
   *                     day:
   *                       type: integer
   *                     month:
   *                       type: integer
   *                     year:
   *                       type: integer
   *                 author:
   *                   type: string
   *                 algorithm:
   *                   type: string
   *                 docks:
   *                   type: array
   *                   items:
   *                     type: object
   *                     properties:
   *                       dockId:
   *                         type: string
   *                 resources:
   *                   type: array
   *                   items:
   *                     type: object
   *                     properties:
   *                       resourceId:
   *                         type: string
   *                       dockId:
   *                         type: string
   *                       assignedStaffId:
   *                         type: string
   *                         nullable: true
   *                 staff:
   *                   type: array
   *                   items:
   *                     type: object
   *                     properties:
   *                       staffId:
   *                         type: string
   *                       dockId:
   *                         type: string
   *                       assignedResourceId:
   *                         type: string
   *                         nullable: true
   *                 operations:
   *                   type: array
   *                   items:
   *                     type: object
   *                     properties:
   *                       imo:
   *                         type: string
   *                       dockId:
   *                         type: string
   *                       timeWindow:
   *                         type: object
   *                         properties:
   *                           startHour:
   *                             type: integer
   *                           endHour:
   *                             type: integer
   *                       assignedResourceId:
   *                         type: string
   *                       assignedStaffId:
   *                         type: string
   *                 createdAt:
   *                   type: object
   *                   properties:
   *                     day:
   *                       type: integer
   *                     month:
   *                       type: integer
   *                     year:
   *                       type: integer
   *       400:
   *         description: Invalid input - validation failed
   *         content:
   *           application/json:
   *             schema:
   *               type: object
   *               properties:
   *                 error:
   *                   type: string
   *                   example: "Operation plan must include at least one dock"
   *       401:
   *         description: Unauthorized - Authentication required
   *       403:
   *         description: Forbidden - Insufficient permissions
   */
  route.post(
    '/',
    isAuth,
    authorize([Role.LogisticsOperator, Role.Admin]),
    (req, res, next) => ctrl.createOperationPlan(req as AuthenticatedRequest, res, next)
  );

    /**
     * @openapi
     * /operationplans/generate:
     *   post:
     *     tags:
     *       - OperationPlans
     *     summary: Generate an Operation Plan DTO from cargo manifest data
     *     requestBody:
     *       required: true
     *       content:
     *         application/json:
     *           schema:
     *             type: object
     *             required: [imo, day, author, algorithm, dockId, resourceId, staffId, totalTimeHours, startHour]
     *             properties:
     *               imo:
     *                 type: string
     *                 example: "1234567"
     *               day:
     *                 $ref: '#/components/schemas/DateVO'
     *               author:
     *                 type: string
     *                 example: "user-123"
     *               algorithm:
     *                 type: string
     *                 example: "Heuristic"
     *               dockId:
     *                 type: string
     *                 example: "dock-1"
     *               resourceId:
     *                 type: string
     *                 example: "crane-1"
     *               staffId:
     *                 type: string
     *                 example: "staff-1"
     *               totalTimeHours:
     *                 type: integer
     *                 example: 6
     *               preparingTimeHours:
     *                 type: integer
     *                 example: 1
     *               unloadingTimeHours:
     *                 type: integer
     *                 example: 2
     *               loadingTimeHours:
     *                 type: integer
     *                 example: 3
     *               startHour:
     *                 type: integer
     *                 example: 8
     *           example:
     *             imo: "1234567"
     *             day:
     *               day: 19
     *               month: 12
     *               year: 2025
     *             author: "user-123"
     *             algorithm: "Heuristic"
     *             dockId: "dock-1"
     *             resourceId: "crane-1"
     *             staffId: "staff-1"
     *             totalTimeHours: 6
     *             preparingTimeHours: 1
     *             unloadingTimeHours: 2
     *             loadingTimeHours: 3
     *             startHour: 8
     *     responses:
     *       200:
     *         description: Generated Operation Plan DTO (not saved)
     *       400:
     *         description: Invalid input - validation failed
     *       401:
     *         description: Unauthorized - Authentication required
     *       403:
     *         description: Forbidden - Insufficient permissions
     */
    route.post(
        '/generate',
        isAuth,
        authorize([Role.LogisticsOperator, Role.Admin]),
        (req, res, next) => ctrl.generateFromCargoManifest(req as AuthenticatedRequest, res, next)
    );

    /**
     * @openapi
     * /operationplans/missing:
     *   post:
     *     tags:
     *       - OperationPlans
     *     summary: Identify VVNs without Operation Plans (US 4.1.5)
     *     requestBody:
     *       required: true
     *       content:
     *         application/json:
     *           schema:
     *             type: object
     *             properties:
     *               imos:
     *                 type: array
     *                 items:
     *                   type: string
     *                 example: ["1234567", "7654321"]
     *           example:
     *             imos: ["1234567", "7654321", "9876543"]
     *     responses:
     *       200:
     *         description: List of IMO numbers without operation plans
     *         content:
     *           application/json:
     *             schema:
     *               type: object
     *               properties:
     *                 day:
     *                   type: integer
     *                 month:
     *                   type: integer
     *                 year:
     *                   type: integer
     *                 missingImos:
     *                   type: array
     *                   items:
     *                     type: string
     *       400:
     *         description: Invalid request parameters
     *       401:
     *         description: Unauthorized
     *       403:
     *         description: Forbidden
     */
    route.post(
        '/missing',
        isAuth,
        authorize([Role.LogisticsOperator, Role.Admin]),
        (req, res, next) => ctrl.getVvnsWithoutPlan(req as AuthenticatedRequest, res, next)
    );

    /**
     * @openapi
     * /operationplans/regenerate:
     *   post:
     *     tags:
     *       - OperationPlans
     *     summary: Regenerate all Operation Plans for a specific day
     *     requestBody:
     *       required: true
     *       content:
     *         application/json:
     *           schema:
     *             type: object
     *             required: [day, month, year, author, algorithm, cargoManifests]
     *             properties:
     *               day:
     *                 type: integer
     *                 example: 17
     *               month:
     *                 type: integer
     *                 example: 12
     *               year:
     *                 type: integer
     *                 example: 2025
     *               author:
     *                 type: string
     *                 example: "user-123"
     *               algorithm:
     *                 type: string
     *                 example: "GreedyAlgorithm"
     *               cargoManifests:
     *                 type: array
     *                 items:
     *                   type: object
     *                   properties:
     *                     imo:
     *                       type: string
     *                     dockId:
     *                       type: string
     *                     resourceId:
     *                       type: string
     *                     staffId:
     *                       type: string
     *                     totalTimeHours:
     *                       type: integer
     *                     unloadingTimeHours:
     *                       type: integer
     *                     loadingTimeHours:
     *                       type: integer
     *                     startHour:
     *                       type: integer
     *           example:
     *             day: 17
     *             month: 12
     *             year: 2025
     *             author: "user-123"
     *             algorithm: "GreedyAlgorithm"
     *             cargoManifests:
     *               - imo: "1234567"
     *                 dockId: "dock-1"
     *                 resourceId: "crane-1"
     *                 staffId: "staff-1"
     *                 totalTimeHours: 8
     *                 unloadingTimeHours: 3
     *                 loadingTimeHours: 4
     *                 startHour: 8
     *     responses:
     *       200:
     *         description: Plans regenerated successfully
     *         content:
     *           application/json:
     *             schema:
     *               type: object
     *               properties:
     *                 message:
     *                   type: string
     *                 regeneratedPlans:
     *                   type: array
     *                   items:
     *                     type: object
     *       400:
     *         description: Invalid request data
     *       401:
     *         description: Unauthorized
     *       403:
     *         description: Forbidden
     *       500:
     *         description: Failed to regenerate plans
     */
    route.post(
        '/regenerate',
        isAuth,
        authorize([Role.LogisticsOperator, Role.Admin]),
        (req, res, next) => ctrl.regeneratePlansForDay(req as AuthenticatedRequest, res, next)
    );

    /**
     * @openapi
     * /operationplans/update/{id}:
     *   put:
     *     tags:
     *       - OperationPlans
     *     summary: Update an existing Operation Plan
     *     requestBody:
     *       required: true
     *       content:
     *         application/json:
     *           schema:
     *             type: object
     *             required: [changeReason]
     *             properties:
     *               changeReason:
     *                 type: string
     *                 example: "Crane-1 unavailable, reassigned to Crane-2"
     *               day:
     *                 $ref: '#/components/schemas/DateVO'
     *               docks:
     *                 type: array
     *                 items:
     *                   $ref: '#/components/schemas/Dock'
     *               resources:
     *                 type: array
     *                 items:
     *                   $ref: '#/components/schemas/Resource'
     *               staff:
     *                 type: array
     *                 items:
     *                   $ref: '#/components/schemas/Staff'
     *               operations:
     *                 type: array
     *                 items:
     *                   $ref: '#/components/schemas/Operation'
     *           example:
     *             changeReason: "Crane-1 unavailable, reassigned to Crane-2"
     *             day:
     *               day: 19
     *               month: 12
     *               year: 2025
     *             docks:
     *               - dockId: "dock-1"
     *             resources:
     *               - resourceId: "crane-2"
     *                 dockId: "dock-1"
     *                 assignedStaffId: null
     *             staff:
     *               - staffId: "staff-1"
     *                 dockId: "dock-1"
     *                 assignedResourceId: "crane-2"
     */
    route.put(
        '/update/:id',
        isAuth,
        authorize([Role.LogisticsOperator, Role.Admin]),
        (req, res, next) => ctrl.updateOperationPlan(req as AuthenticatedRequest, res, next)
    );
};

