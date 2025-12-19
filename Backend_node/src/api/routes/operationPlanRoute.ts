import {Router} from 'express';
import {Container} from 'typedi';
import {isAuth, authorize, Role} from '../middlewares/index.js';
import type {AuthenticatedRequest} from '../middlewares/index.js';
import OperationPlanController from '../../controllers/OperationPlanController.js';

const route = Router();

/**
 * OperationPlan Routes - US 4.1.2
 * POST endpoint to store operation plans that were already generated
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
     * /operationplans:
     *   post:
     *     tags:
     *       - OperationPlans
     *     summary: Create and store an Operation Plan (US 4.1.2)
     *     description: |
     *       Stores an operation plan in the OEM module. The plan is already generated by the Planning & Scheduling module.
     *
     *       **The ID is automatically generated** in incremental format: OP-1, OP-2, OP-3, etc.
     *
     *       **Business Rules:**
     *       - The operation plan MUST include at least one dock
     *       - The operation plan MUST include at least one resource (PhysicalResource like crane)
     *       - The operation plan MUST include at least one staff member
     *       - Resources, staff, and operations must reference valid docks
     *       - Operation's assigned resource and staff must be at the same dock as the operation
     *       - The day must be today or in the future
     *       - The createdAt can be a past date (for audit purposes)
     *     security:
     *       - bearerAuth: []
     *     requestBody:
     *       required: true
     *       content:
     *         application/json:
     *           schema:
     *             type: object
     *             required:
     *               - day
     *               - author
     *               - algorithm
     *               - docks
     *               - resources
     *               - staff
     *               - operations
     *               - createdAt
     *             properties:
     *               day:
     *                 type: object
     *                 required:
     *                   - day
     *                   - month
     *                   - year
     *                 properties:
     *                   day:
     *                     type: integer
     *                     minimum: 1
     *                     maximum: 31
     *                     example: 15
     *                   month:
     *                     type: integer
     *                     minimum: 1
     *                     maximum: 12
     *                     example: 12
     *                   year:
     *                     type: integer
     *                     minimum: 2025
     *                     example: 2025
     *               author:
     *                 type: string
     *                 example: user-123
     *                 description: ID of the user who created/generated the plan (for audit trail)
     *               algorithm:
     *                 type: string
     *                 enum: [Bruteforce, Heuristic, Genetic]
     *                 example: Heuristic
     *                 description: Algorithm used to generate this plan
     *               docks:
     *                 type: array
     *                 description: List of docks available for the plan (at least 1 required)
     *                 items:
     *                   type: object
     *                   required:
     *                     - dockId
     *                   properties:
     *                     dockId:
     *                       type: string
     *                       example: dock-1
     *                       description: Unique identifier for the dock
     *               resources:
     *                 type: array
     *                 description: List of physical resources available for the plan (at least 1 required)
     *                 items:
     *                   type: object
     *                   required:
     *                     - resourceId
     *                     - dockId
     *                   properties:
     *                     resourceId:
     *                       type: string
     *                       example: crane-1
     *                       description: Unique identifier for the resource
     *                     dockId:
     *                       type: string
     *                       example: dock-1
     *                       description: Dock where this resource is located
     *                     assignedStaffId:
     *                       type: string
     *                       nullable: true
     *                       example: staff-1
     *                       description: Staff member assigned to operate this resource (optional)
     *               staff:
     *                 type: array
     *                 description: List of staff members available for the plan (at least 1 required)
     *                 items:
     *                   type: object
     *                   required:
     *                     - staffId
     *                     - dockId
     *                   properties:
     *                     staffId:
     *                       type: string
     *                       example: staff-1
     *                       description: Unique identifier for the staff member
     *                     dockId:
     *                       type: string
     *                       example: dock-1
     *                       description: Dock where this staff member works
     *                     assignedResourceId:
     *                       type: string
     *                       nullable: true
     *                       example: crane-1
     *                       description: Resource this staff member is assigned to operate (optional)
     *               operations:
     *                 type: array
     *                 description: List of operations in the plan
     *                 items:
     *                   type: object
     *                   required:
     *                     - imo
     *                     - dockId
     *                     - timeWindow
     *                     - assignedResourceId
     *                     - assignedStaffId
     *                   properties:
     *                     imo:
     *                       type: string
     *                       example: "1234567"
     *                       description: Vessel IMO number (7 digits)
     *                     dockId:
     *                       type: string
     *                       example: dock-1
     *                       description: Dock where this operation takes place
     *                     timeWindow:
     *                       type: object
     *                       required:
     *                         - startHour
     *                         - endHour
     *                       properties:
     *                         startHour:
     *                           type: integer
     *                           minimum: 1
     *                           maximum: 24
     *                           example: 8
     *                         endHour:
     *                           type: integer
     *                           minimum: 1
     *                           maximum: 24
     *                           example: 12
     *                     assignedResourceId:
     *                       type: string
     *                       example: crane-1
     *                       description: Resource assigned to this operation (must be at the same dock)
     *                     assignedStaffId:
     *                       type: string
     *                       example: staff-1
     *                       description: Staff member assigned to this operation (must be at the same dock)
     *               createdAt:
     *                 type: object
     *                 required:
     *                   - day
     *                   - month
     *                   - year
     *                 properties:
     *                   day:
     *                     type: integer
     *                     example: 14
     *                   month:
     *                     type: integer
     *                     example: 12
     *                   year:
     *                     type: integer
     *                     example: 2025
     *           example:
     *             day:
     *               day: 16
     *               month: 12
     *               year: 2025
     *             author: user-123
     *             algorithm: Heuristic
     *             docks:
     *               - dockId: dock-1
     *               - dockId: dock-2
     *             resources:
     *               - resourceId: crane-1
     *                 dockId: dock-1
     *                 assignedStaffId: staff-1
     *               - resourceId: crane-2
     *                 dockId: dock-2
     *                 assignedStaffId: staff-2
     *             staff:
     *               - staffId: staff-1
     *                 dockId: dock-1
     *                 assignedResourceId: crane-1
     *               - staffId: staff-2
     *                 dockId: dock-2
     *                 assignedResourceId: crane-2
     *             operations:
     *               - imo: "1234567"
     *                 dockId: dock-1
     *                 timeWindow:
     *                   startHour: 8
     *                   endHour: 12
     *                 assignedResourceId: crane-1
     *                 assignedStaffId: staff-1
     *               - imo: "7654321"
     *                 dockId: dock-2
     *                 timeWindow:
     *                   startHour: 13
     *                   endHour: 17
     *                 assignedResourceId: crane-2
     *                 assignedStaffId: staff-2
     *             createdAt:
     *               day: 15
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
     *     description: |
     *       Generates an Operation Plan DTO from cargo manifest data.
     *       Creates operations in order: Preparing -> Unloading -> Loading
     *       Returns the generated DTO **without saving** to database.
     *       Use POST /operationplans to save the returned DTO.
     *     security:
     *       - bearerAuth: []
     *     requestBody:
     *       required: true
     *       content:
     *         application/json:
     *           schema:
     *             type: object
     *             required:
     *               - imo
     *               - day
     *               - author
     *               - algorithm
     *               - dockId
     *               - resourceId
     *               - staffId
     *               - totalTimeHours
     *               - unloadingTimeHours
     *               - loadingTimeHours
     *               - startHour
     *             properties:
     *               imo:
     *                 type: string
     *                 example: "1234567"
     *                 description: Vessel IMO number (7 digits)
     *               day:
     *                 type: object
     *                 properties:
     *                   day:
     *                     type: integer
     *                     example: 20
     *                   month:
     *                     type: integer
     *                     example: 12
     *                   year:
     *                     type: integer
     *                     example: 2025
     *               author:
     *                 type: string
     *                 example: user-123
     *               algorithm:
     *                 type: string
     *                 enum: [Bruteforce, Heuristic, Genetic]
     *                 example: Heuristic
     *               dockId:
     *                 type: string
     *                 example: dock-1
     *               resourceId:
     *                 type: string
     *                 example: crane-1
     *               staffId:
     *                 type: string
     *                 example: staff-1
     *               totalTimeHours:
     *                 type: integer
     *                 example: 6
     *                 description: Total time VVN at port in hours
     *               preparingTimeHours:
     *                 type: integer
     *                 example: 1
     *                 description: Time for preparing operations in hours (optional, defaults to 0)
     *               unloadingTimeHours:
     *                 type: integer
     *                 example: 2
     *                 description: Time for unloading operations in hours
     *               loadingTimeHours:
     *                 type: integer
     *                 example: 3
     *                 description: Time for loading operations in hours
     *               startHour:
     *                 type: integer
     *                 minimum: 1
     *                 maximum: 24
     *                 example: 8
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
     *     description: |
     *       Returns a list of VVN IMO numbers that do not have an operation plan for the specified day.
     *       This helps Logistics Operators identify missing plans that need to be generated.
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
     *     requestBody:
     *       required: true
     *       content:
     *         application/json:
     *           schema:
     *             type: object
     *             required:
     *               - imos
     *             properties:
     *               imos:
     *                 type: array
     *                 description: Array of all VVN IMO numbers scheduled for that day
     *                 items:
     *                   type: string
     *                   pattern: '^[0-9]{7}$'
     *                 example: ["1234567", "7654321", "9876543"]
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
     *     summary: Regenerate all Operation Plans for a specific day (US 4.1.5)
     *     description: |
     *       **WARNING:** This endpoint will DELETE all existing operation plans for the specified day
     *       and create new ones based on the provided cargo manifests.
     *
     *       This is useful when:
     *       - One or more VVNs are missing operation plans for a day
     *       - Plans need to be recalculated with a different algorithm
     *       - Plans need to be updated with new data
     *
     *       The operator MUST be warned before confirming this action.
     *
     *       **Metadata recorded:**
     *       - Creation date (current timestamp)
     *       - Author (user who triggered regeneration)
     *       - Algorithm used
     *     security:
     *       - bearerAuth: []
     *     requestBody:
     *       required: true
     *       content:
     *         application/json:
     *           schema:
     *             type: object
     *             required:
     *               - day
     *               - month
     *               - year
     *               - author
     *               - algorithm
     *               - cargoManifests
     *             properties:
     *               day:
     *                 type: integer
     *                 minimum: 1
     *                 maximum: 31
     *                 example: 17
     *               month:
     *                 type: integer
     *                 minimum: 1
     *                 maximum: 12
     *                 example: 12
     *               year:
     *                 type: integer
     *                 minimum: 2025
     *                 example: 2025
     *               author:
     *                 type: string
     *                 description: ID of the user triggering regeneration
     *                 example: user-123
     *               algorithm:
     *                 type: string
     *                 description: Scheduling algorithm to use
     *                 example: GreedyAlgorithm
     *               cargoManifests:
     *                 type: array
     *                 description: Array of cargo manifest data for all VVNs on that day
     *                 items:
     *                   type: object
     *                   required:
     *                     - imo
     *                     - dockId
     *                     - resourceId
     *                     - staffId
     *                     - totalTimeHours
     *                     - unloadingTimeHours
     *                     - loadingTimeHours
     *                     - startHour
     *                   properties:
     *                     imo:
     *                       type: string
     *                       pattern: '^[0-9]{7}$'
     *                       example: "1234567"
     *                     dockId:
     *                       type: string
     *                       example: "DockA"
     *                     resourceId:
     *                       type: string
     *                       example: "Crane01"
     *                     staffId:
     *                       type: string
     *                       example: "Staff001"
     *                     totalTimeHours:
     *                       type: number
     *                       example: 8
     *                     preparingTimeHours:
     *                       type: number
     *                       example: 1
     *                     unloadingTimeHours:
     *                       type: number
     *                       example: 3
     *                     loadingTimeHours:
     *                       type: number
     *                       example: 4
     *                     startHour:
     *                       type: integer
     *                       minimum: 1
     *                       maximum: 24
     *                       example: 8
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
     *     summary: Update an existing Operation Plan (US 4.1.4)
     *     description: |
     *       Allows a Logistics Operator to manually update an Operation Plan for last-minute adjustments.
     *
     *       **Fields that CAN be updated:**
     *       - day (operation date)
     *       - docks (list of docks)
     *       - resources (crane assignments, dock locations, staff assignments)
     *       - staff (staff assignments, dock locations, resource assignments)
     *       - operations (IMO, dock, time windows, resource/staff assignments)
     *
     *       **Fields that CANNOT be updated (automatically preserved):**
     *       - id (unique code)
     *       - createdAt (original creation date)
     *       - author (original plan creator)
     *       - algorithm (original algorithm used)
     *
     *       **Validation:**
     *       - All business rules are validated (e.g., resources/staff at correct docks)
     *       - System checks for conflicts with other plans (resource/staff double-booking)
     *       - If conflicts detected, returns 400 with conflict details
     *
     *       **Change Logging:**
     *       - All changes are logged with date, current user, and reason
     *       - Change reason is REQUIRED for audit trail
     *     security:
     *       - bearerAuth: []
     *     parameters:
     *       - in: path
     *         name: id
     *         required: true
     *         schema:
     *           type: string
     *         description: The Operation Plan domain ID to update (e.g., "OP-2025-00001")
     *         example: "OP-2025-00001"
     *     requestBody:
     *       required: true
     *       content:
     *         application/json:
     *           schema:
     *             type: object
     *             required:
     *               - changeReason
     *               - day
     *               - docks
     *               - resources
     *               - staff
     *               - operations
     *             properties:
     *               changeReason:
     *                 type: string
     *                 description: REQUIRED - Brief reason for the manual change (for audit logs)
     *                 example: "Crane-1 unavailable, reassigned to Crane-2"
     *               day:
     *                 type: object
     *                 description: Updated operation date
     *                 required:
     *                   - day
     *                   - month
     *                   - year
     *                 properties:
     *                   day:
     *                     type: integer
     *                     minimum: 1
     *                     maximum: 31
     *                     example: 18
     *                   month:
     *                     type: integer
     *                     minimum: 1
     *                     maximum: 12
     *                     example: 12
     *                   year:
     *                     type: integer
     *                     minimum: 2025
     *                     example: 2025
     *               docks:
     *                 type: array
     *                 description: Updated list of docks
     *                 items:
     *                   type: object
     *                   required:
     *                     - dockId
     *                   properties:
     *                     dockId:
     *                       type: string
     *                       example: dock-1
     *               resources:
     *                 type: array
     *                 description: Updated crane/resource assignments
     *                 items:
     *                   type: object
     *                   required:
     *                     - resourceId
     *                     - dockId
     *                   properties:
     *                     resourceId:
     *                       type: string
     *                       example: crane-2
     *                     dockId:
     *                       type: string
     *                       example: dock-1
     *                     assignedStaffId:
     *                       type: string
     *                       nullable: true
     *                       example: staff-1
     *               staff:
     *                 type: array
     *                 description: Updated staff assignments
     *                 items:
     *                   type: object
     *                   required:
     *                     - staffId
     *                     - dockId
     *                   properties:
     *                     staffId:
     *                       type: string
     *                       example: staff-1
     *                     dockId:
     *                       type: string
     *                       example: dock-1
     *                     assignedResourceId:
     *                       type: string
     *                       nullable: true
     *                       example: crane-2
     *               operations:
     *                 type: array
     *                 description: Updated operations with new time windows or assignments
     *                 items:
     *                   type: object
     *                   required:
     *                     - imo
     *                     - operationType
     *                     - dockId
     *                     - timeWindow
     *                     - assignedResourceId
     *                     - assignedStaffId
     *                   properties:
     *                     imo:
     *                       type: string
     *                       example: "1234567"
     *                     operationType:
     *                       type: string
     *                       enum: [Preparing, Unloading, Loading]
     *                       example: Loading
     *                     dockId:
     *                       type: string
     *                       example: dock-1
     *                     timeWindow:
     *                       type: object
     *                       required:
     *                         - startHour
     *                         - endHour
     *                       properties:
     *                         startHour:
     *                           type: integer
     *                           minimum: 1
     *                           maximum: 24
     *                           example: 10
     *                         endHour:
     *                           type: integer
     *                           minimum: 1
     *                           maximum: 24
     *                           example: 14
     *                     assignedResourceId:
     *                       type: string
     *                       example: crane-2
     *                     assignedStaffId:
     *                       type: string
     *                       example: staff-1
     *     responses:
     *       200:
     *         description: Successfully updated Operation Plan (with preserved original author, algorithm, createdAt)
     *         content:
     *           application/json:
     *             schema:
     *               type: object
     *               properties:
     *                 id:
     *                   type: string
     *                   example: "OP-2025-00001"
     *                 author:
     *                   type: string
     *                   description: Original plan creator (preserved)
     *                   example: user-123
     *                 algorithm:
     *                   type: string
     *                   description: Original algorithm (preserved)
     *                   example: Heuristic
     *                 createdAt:
     *                   type: object
     *                   description: Original creation date (preserved)
     *                 day:
     *                   type: object
     *                   description: Updated operation date
     *                 docks:
     *                   type: array
     *                   description: Updated docks
     *                 resources:
     *                   type: array
     *                   description: Updated resources
     *                 staff:
     *                   type: array
     *                   description: Updated staff
     *                 operations:
     *                   type: array
     *                   description: Updated operations
     *                 changeLogs:
     *                   type: array
     *                   description: Audit trail of all changes
     *                   items:
     *                     type: object
     *                     properties:
     *                       author:
     *                         type: string
     *                       date:
     *                         type: object
     *                       reason:
     *                         type: string
     *       400:
     *         description: Validation failed or conflicts detected
     *         content:
     *           application/json:
     *             schema:
     *               type: object
     *               properties:
     *                 error:
     *                   type: string
     *                   example: "Conflicts detected: Resource 'crane-2' double-booked between plan OP-2025-00001 and OP-2025-00002 for IMO 1234567"
     *       401:
     *         description: Unauthorized - Authentication required
     *       403:
     *         description: Forbidden - Insufficient permissions
     *       404:
     *         description: Operation Plan not found
     */
    route.put(
        '/update/:id',
        isAuth,
        authorize([Role.LogisticsOperator, Role.Admin]),
        (req, res, next) => ctrl.updateOperationPlan(req as AuthenticatedRequest, res, next)
    );
};
