import { Router } from 'express';
import { Container } from 'typedi';
import { isAuth, authorize, Role } from '../middlewares/index.js';
import type { AuthenticatedRequest } from '../middlewares/index.js';
import VveController from '../../controllers/VveController.js';

const route = Router();

/**
 * @openapi
 * components:
 *   schemas:
 *     VesselVisitExecution:
 *       type: object
 *       required: [vveId, vvnId, arrivalTime, userId, status]
 *       properties:
 *         vveId:
 *           type: string
 *           description: Auto-generated ID following VVN pattern (YYYY-PORTCODE-VVENNNNNN)
 *           example: 2025-APRAM-VVE000001
 *         vvnId:
 *           type: string
 *           description: Reference to the Vessel Visit Notification
 *           example: 2025-APRAM-000005
 *         vesselIMO:
 *           type: string
 *           description: Vessel identifier (IMO number) - recorded as per AC
 *           example: "9074729"
 *         arrivalTime:
 *           type: string
 *           format: date-time
 *           description: Actual arrival time at the port
 *           example: "2025-12-27T14:30:00Z"
 *         userId:
 *           type: string
 *           description: ID of the Logistics Operator who created the record
 *           example: user123
 *         status:
 *           type: string
 *           description: Status of the vessel visit execution
 *           enum: [InProgress, Completed, Cancelled]
 *           example: InProgress
 *     VveCreateRequest:
 *       type: object
 *       required: [vvnId, arrivalTime]
 *       properties:
 *         vvnId:
 *           type: string
 *           description: VVN ID (must be approved)
 *           example: 2025-APRAM-000005
 *         arrivalTime:
 *           type: string
 *           format: date-time
 *           description: Actual arrival time
 *           example: "2025-12-27T14:30:00Z"
 *         status:
 *           type: string
 *           description: Optional status (defaults to InProgress)
 *           example: InProgress
 */

export default (app: Router) => {
    app.use('/vessel-visit-executions', route);

    const ctrl = Container.get(VveController);

    /**
     * @openapi
     * /vessel-visit-executions:
     *   get:
     *     tags:
     *       - VesselVisitExecutions
     *     summary: Get all Vessel Visit Executions
     *     description: Returns all vessel visit execution records
     *     security:
     *       - bearerAuth: []
     *     responses:
     *       200:
     *         description: List of all VVEs
     *         content:
     *           application/json:
     *             schema:
     *               type: object
     *               properties:
     *                 count:
     *                   type: integer
     *                 data:
     *                   type: array
     *                   items:
     *                     $ref: '#/components/schemas/VesselVisitExecution'
     *       401:
     *         description: Unauthorized
     *       403:
     *         description: Forbidden
     */
    route.get(
        '/',
        isAuth,
        authorize([Role.LogisticsOperator, Role.Admin]),
        (req, res, next) => ctrl.getAllVves(req as AuthenticatedRequest, res, next)
    );

    /**
     * @openapi
     * /vessel-visit-executions:
     *   post:
     *     tags:
     *       - VesselVisitExecutions
     *     summary: Create a new Vessel Visit Execution
     *     description: |
     *       Creates a VVE when a vessel arrives.
     *       - Automatically extracts userId from JWT token
     *       - Validates that VVN exists and is approved
     *       - Sets status to "InProgress" by default
     *     security:
     *       - bearerAuth: []
     *     requestBody:
     *       required: true
     *       content:
     *         application/json:
     *           schema:
     *             $ref: '#/components/schemas/VveCreateRequest'
     *           examples:
     *             createVvePayload:
     *               summary: Example payload to create a VVE
     *               value:
     *                 vvnId: "2025-APRAM-000005"
     *                 arrivalTime: "2025-12-27T14:30:00Z"
     *                 userId: "operator-1"
     *     responses:
     *       201:
     *         description: VVE successfully created
     *         content:
     *           application/json:
     *             schema:
     *               type: object
     *               properties:
     *                 message:
     *                   type: string
     *                 data:
     *                   $ref: '#/components/schemas/VesselVisitExecution'
     *       400:
     *         description: Bad Request - Invalid data or VVN not approved
     *       401:
     *         description: Unauthorized
     *       403:
     *         description: Forbidden - Only Logistics Operators and Admins
     *       404:
     *         description: VVN not found
     *       503:
     *         description: Main backend unavailable
     */
    route.post(
        '/',
        isAuth,
        authorize([Role.LogisticsOperator, Role.Admin]),
        (req, res, next) => ctrl.createVve(req as AuthenticatedRequest, res, next)
    );

    /**
     * @openapi
     * /vessel-visit-executions/filter/date-range:
     *   get:
     *     tags:
     *       - VesselVisitExecutions
     *     summary: Get VVEs filtered by date range
     *     description: Returns all vessel visit executions within a specified date range
     *     security:
     *       - bearerAuth: []
     *     parameters:
     *       - name: startDate
     *         in: query
     *         required: true
     *         schema:
     *           type: string
     *           format: date-time
     *         description: Start date for the filter (ISO 8601 format)
     *         example: "2026-01-01T00:00:00Z"
     *       - name: endDate
     *         in: query
     *         required: true
     *         schema:
     *           type: string
     *           format: date-time
     *         description: End date for the filter (ISO 8601 format)
     *         example: "2026-01-31T23:59:59Z"
     *     responses:
     *       200:
     *         description: List of VVEs within date range
     *         content:
     *           application/json:
     *             schema:
     *               type: object
     *               properties:
     *                 count:
     *                   type: integer
     *                 startDate:
     *                   type: string
     *                 endDate:
     *                   type: string
     *                 data:
     *                   type: array
     *                   items:
     *                     $ref: '#/components/schemas/VesselVisitExecution'
     *       400:
     *         description: Bad Request - Missing or invalid dates
     *       401:
     *         description: Unauthorized
     *       403:
     *         description: Forbidden
     */
    route.get(
        '/filter/date-range',
        isAuth,
        authorize([Role.LogisticsOperator, Role.Admin]),
        (req, res, next) => ctrl.getVvesByDateRange(req as AuthenticatedRequest, res, next)
    );

    /**
     * @openapi
     * /vessel-visit-executions/by-vvn/{vvnId}:
     *   get:
     *     tags:
     *       - VesselVisitExecutions
     *     summary: Get VVEs for a specific VVN
     *     description: Returns all vessel visit executions associated with a VVN
     *     security:
     *       - bearerAuth: []
     *     parameters:
     *       - name: vvnId
     *         in: path
     *         required: true
     *         schema:
     *           type: string
     *         description: The VVN ID
     *         example: 2025-APRAM-000005
     *     responses:
     *       200:
     *         description: List of VVEs for the VVN
     *         content:
     *           application/json:
     *             schema:
     *               type: object
     *               properties:
     *                 vvnId:
     *                   type: string
     *                 count:
     *                   type: integer
     *                 data:
     *                   type: array
     *                   items:
     *                     $ref: '#/components/schemas/VesselVisitExecution'
     *       400:
     *         description: Bad Request
     *       401:
     *         description: Unauthorized
     *       403:
     *         description: Forbidden
     */
    route.get(
        '/by-vvn/:vvnId',
        isAuth,
        authorize([Role.LogisticsOperator, Role.Admin]),
        (req, res, next) => ctrl.getVvesByVvnId(req as AuthenticatedRequest, res, next)
    );

    /**
     * @openapi
     * /vessel-visit-executions/{id}:
     *   get:
     *     tags:
     *       - VesselVisitExecutions
     *     summary: Get a VVE by ID
     *     description: Retrieves a specific vessel visit execution record
     *     security:
     *       - bearerAuth: []
     *     parameters:
     *       - name: id
     *         in: path
     *         required: true
     *         schema:
     *           type: string
     *         description: The VVE ID
     *         example: 2025-APRAM-VVE000001
     *     responses:
     *       200:
     *         description: VVE found
     *         content:
     *           application/json:
     *             schema:
     *               $ref: '#/components/schemas/VesselVisitExecution'
     *       404:
     *         description: VVE not found
     *       401:
     *         description: Unauthorized
     *       403:
     *         description: Forbidden
     */
    route.get(
        '/:id',
        isAuth,
        authorize([Role.LogisticsOperator, Role.Admin]),
        (req, res, next) => ctrl.getVveById(req as AuthenticatedRequest, res, next)
    );

    /**
     * @openapi
     * /vessel-visit-executions/{id}/complete:
     *   put:
     *     tags:
     *       - VesselVisitExecutions
     *     summary: Mark VVE as completed
     *     description: Updates the status of a VVE to "Completed"
     *     security:
     *       - bearerAuth: []
     *     parameters:
     *       - name: id
     *         in: path
     *         required: true
     *         schema:
     *           type: string
     *         description: The VVE ID
     *         example: 2025-APRAM-VVE000001
     *     responses:
     *       200:
     *         description: VVE marked as completed
     *         content:
     *           application/json:
     *             schema:
     *               type: object
     *               properties:
     *                 message:
     *                   type: string
     *                 data:
     *                   $ref: '#/components/schemas/VesselVisitExecution'
     *       400:
     *         description: Bad Request
     *       401:
     *         description: Unauthorized
     *       403:
     *         description: Forbidden
     *       404:
     *         description: VVE not found
     */
    route.put(
        '/:id/complete',
        isAuth,
        authorize([Role.LogisticsOperator, Role.Admin]),
        (req, res, next) => ctrl.completeVve(req as AuthenticatedRequest, res, next)
    );

    /**
     * @openapi
     * /vessel-visit-executions/{id}/status/complete:
     *   put:
     *     tags:
     *       - VesselVisitExecutions
     *     summary: Update VVE status to completed
     *     description: Alternative endpoint to update the status of a VVE to "Completed"
     *     security:
     *       - bearerAuth: []
     *     parameters:
     *       - name: id
     *         in: path
     *         required: true
     *         schema:
     *           type: string
     *         description: The VVE ID
     *         example: 2025-APRAM-VVE000001
     *     responses:
     *       200:
     *         description: VVE status updated to completed
     *         content:
     *           application/json:
     *             schema:
     *               type: object
     *               properties:
     *                 message:
     *                   type: string
     *                 data:
     *                   $ref: '#/components/schemas/VesselVisitExecution'
     *       400:
     *         description: Bad Request
     *       401:
     *         description: Unauthorized
     *       403:
     *         description: Forbidden
     *       404:
     *         description: VVE not found
     */
    route.put(
        '/:id/status/complete',
        isAuth,
        authorize([Role.LogisticsOperator, Role.Admin]),
        (req, res, next) => ctrl.updateStatusVVe(req as AuthenticatedRequest, res, next)
    );

    /**
     * @openapi
     * /vessel-visit-executions/{vveId}/berth-info:
     *   patch:
     *     tags:
     *       - VesselVisitExecutions
     *     summary: Update berth information for a VVE
     *     description: Updates berth details such as dock ID and actual arrival time for a specific VVE
     *     security:
     *       - bearerAuth: []
     *     parameters:
     *       - name: vveId
     *         in: path
     *         required: true
     *         schema:
     *           type: string
     *         description: The VVE ID
     *         example: 2025-APRAM-VVE000001
     *     requestBody:
     *       required: true
     *       content:
     *         application/json:
     *           schema:
     *             type: object
     *             properties:
     *               dockId:
     *                 type: string
     *                 description: The Dock ID
     *                 example: D00001
     *               actualArrive:
     *                 type: string
     *                 format: date-time
     *                 description: The actual arrival time
     *                 example: "2025-12-27T15:00:00Z"
     *               userId:
     *                 type: string
     *                 description: ID of the user making the update
     *                 example: user123
     *               notes:
     *                 type: string
     *                 description: Additional notes for the update
     *                 example: "Vessel berthed successfully."
     *     responses:
     *       200:
     *         description: Berth information updated successfully
     *         content:
     *           application/json:
     *             schema:
     *               type: object
     *               properties:
     *                 message:
     *                   type: string
     *                 data:
     *                   $ref: '#/components/schemas/VesselVisitExecution'
     *       400:
     *         description: Bad Request
     *       401:
     *         description: Unauthorized
     *       403:
     *         description: Forbidden
     *       404:
     *         description: VVE not found
     */
    route.patch(
        '/:vveId/berth-info',
        isAuth,
        authorize([Role.LogisticsOperator, Role.Admin]),
        (req, res, next) => ctrl.updateBerthInfo(req as AuthenticatedRequest, res, next)
    );

    /**
     * @openapi
     * /vessel-visit-executions/{vveId}/operations:
     *   patch:
     *     tags:
     *       - VesselVisitExecutions
     *     summary: Update operations for a VVE
     *     description: Updates operational details for a specific VVE
     *     security:
     *       - bearerAuth: []
     *     parameters:
     *       - name: vveId
     *         in: path
     *         required: true
     *         schema:
     *           type: string
     *         description: The VVE ID
     *         example: 2025-APRAM-VVE000001
     *     requestBody:
     *       required: true
     *       content:
     *         application/json:
     *           schema:
     *             type: object
     *             required: [operations]
     *             properties:
     *               operations:
     *                 type: array
     *                 description: Array of executed operation objects to record for the VVE
     *                 items:
     *                   type: object
     *                   required: [imo, operationType, dockId, startISO, endISO, status]
     *                   properties:
     *                     imo:
     *                       type: string
     *                       description: Vessel IMO (7 digits)
     *                       example: "1234567"
     *                     operationType:
     *                       type: string
     *                       description: Free-text operation type (e.g. "Unloading", "Loading", other custom types)
     *                       example: "Unloading"
     *                     dockId:
     *                       type: string
     *                       description: Dock identifier where the operation took place
     *                       example: "D001"
     *                     startISO:
     *                       type: string
     *                       format: date-time
     *                       description: Operation start timestamp (ISO 8601)
     *                       example: "2025-12-27T10:00:00Z"
     *                     endISO:
     *                       type: string
     *                       format: date-time
     *                       description: Operation end timestamp (ISO 8601)
     *                       example: "2025-12-27T12:30:00Z"
     *                     assignedResourceId:
     *                       type: string
     *                       description: Optional resource used for the operation
     *                       example: "R100"
     *                     assignedStaffId:
     *                       type: string
     *                       description: Optional staff identifier who performed/oversaw the operation
     *                       example: "S200"
     *                     status:
     *                       type: string
     *                       description: Execution status (Started | Completed | Delayed | Canceled)
     *                       example: "Completed"
     *               operatorId:
     *                 type: string
     *                 description: Optional operator identifier (if not taken from JWT)
     *                 example: user123
     *               notes:
     *                 type: string
     *                 description: Optional note to store with the log entry
     *                 example: "Updated operations to reflect actual execution times"
     *     responses:
     *       200:
     *         description: Operations updated successfully
     *         content:
     *           application/json:
     *             schema:
     *               type: object
     *               properties:
     *                 message:
     *                   type: string
     *                 data:
     *                   $ref: '#/components/schemas/VesselVisitExecution'
     *       400:
     *         description: Bad Request
     *       401:
     *         description: Unauthorized
     *       403:
     *         description: Forbidden
     *       404:
     *         description: VVE not found
     */
    route.patch(
        '/:vveId/operations',
        isAuth,
        authorize([Role.LogisticsOperator, Role.Admin]),
        (req, res, next) => ctrl.updateOperations(req as AuthenticatedRequest, res, next)
    );
};
