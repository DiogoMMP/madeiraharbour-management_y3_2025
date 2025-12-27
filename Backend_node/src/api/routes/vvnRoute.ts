import { Router } from 'express';
import { Container } from 'typedi';
import { isAuth, authorize, Role } from '../middlewares/index.js';
import type { AuthenticatedRequest } from '../middlewares/index.js';
import type IVVNController from '../../controllers/IControllers/IVVNController.js';

const route = Router();

export default (app: Router) => {
  app.use('/vvns', route);

  const ctrl = Container.get('VVNController') as IVVNController;

  // TEST ROUTE - Remove after debugging
  route.get('/test', (req, res) => {
    res.json({ message: 'VVN routes are working!', timestamp: new Date().toISOString() });
  });

  /**
   * @openapi
   * /vvns:
   *   get:
   *     tags:
   *       - VVNs
   *     summary: Get all VVNs
   *     description: |
   *       Returns a list of all Vessel Visit Notifications from the main backend API.
   *     security:
   *       - bearerAuth: []
   *     responses:
   *       200:
   *         description: List of all VVNs
   *         content:
   *           application/json:
   *             schema:
   *               type: array
   *               items:
   *                 type: object
   *                 properties:
   *                   vvnId:
   *                     type: string
   *                     example: "VVN-001"
   *                   imo:
   *                     type: string
   *                     example: "1234567"
   *                   vesselName:
   *                     type: string
   *                     example: "MSC Aurora"
   *                   expectedArrivalDate:
   *                     type: string
   *                     format: date-time
   *                   expectedDepartureDate:
   *                     type: string
   *                     format: date-time
   *                   status:
   *                     type: string
   *       401:
   *         description: Unauthorized
   *       403:
   *         description: Forbidden
   *       500:
   *         description: Internal server error
   */
  route.get(
    '/',
    isAuth,
    authorize([Role.LogisticsOperator, Role.Admin]),
    (req, res, next) => ctrl.getAllVVNs(req as AuthenticatedRequest, res, next)
  );

  /**
   * @openapi
   * /vvns/approved:
   *   get:
   *     tags:
   *       - VVNs
   *     summary: Get approved VVNs
   *     description: |
   *       Returns a list of all approved Vessel Visit Notifications from the main backend API.
   *       These are VVNs with status 'Approved' that are ready for vessel visit execution.
   *     security:
   *       - bearerAuth: []
   *     responses:
   *       200:
   *         description: List of approved VVNs
   *         content:
   *           application/json:
   *             schema:
   *               type: array
   *               items:
   *                 type: object
   *                 properties:
   *                   vvnId:
   *                     type: string
   *                     example: "VVN-001"
   *                   imo:
   *                     type: string
   *                     example: "1234567"
   *                   vesselName:
   *                     type: string
   *                     example: "MSC Aurora"
   *                   expectedArrivalDate:
   *                     type: string
   *                     format: date-time
   *                   expectedDepartureDate:
   *                     type: string
   *                     format: date-time
   *                   status:
   *                     type: string
   *                     example: "Approved"
   *       401:
   *         description: Unauthorized
   *       403:
   *         description: Forbidden
   *       500:
   *         description: Internal server error
   */
  route.get(
    '/approved',
    isAuth,
    authorize([Role.LogisticsOperator, Role.Admin]),
    (req, res, next) => ctrl.getApprovedVVNs(req as AuthenticatedRequest, res, next)
  );

  /**
   * @openapi
   * /vvns/without-plan:
   *   get:
   *     tags:
   *       - VVNs
   *     summary: Get VVNs without Operation Plans
   *     description: |
   *       Returns a list of VVN IDs that do NOT have an Operation Plan in the system.
   *
   *       This endpoint fetches all VVNs from the main API, then filters out those that already
   *       have operation plans, returning only the VVN IDs that need plans to be generated.
   *     security:
   *       - bearerAuth: []
   *     responses:
   *       200:
   *         description: List of VVN IDs without operation plans
   *         content:
   *           application/json:
   *             schema:
   *               type: object
   *               properties:
   *                 vvnIds:
   *                   type: array
   *                   description: Array of VVN IDs that need operation plans
   *                   items:
   *                     type: string
   *                   example: ["VVN-001", "VVN-002", "VVN-003"]
   *       401:
   *         description: Unauthorized
   *       403:
   *         description: Forbidden
   *       500:
   *         description: Internal server error
   */
  route.get(
    '/without-plan',
    isAuth,
    authorize([Role.LogisticsOperator, Role.Admin]),
    (req, res, next) => ctrl.getVVNsWithoutOperationPlan(req as AuthenticatedRequest, res, next)
  );

  /**
   * @openapi
   * /vvns/without-plan/day:
   *   get:
   *     tags:
   *       - VVNs
   *     summary: Get VVNs without Operation Plans for a specific day
   *     description: |
   *       Returns a list of VVN IDs that do NOT have an Operation Plan for a specific day.
   *
   *       This endpoint fetches all VVNs scheduled for the specified day from the main API,
   *       then filters out those that already have operation plans for that day,
   *       returning only the VVN IDs that need plans to be generated.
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
   *         description: List of VVN IDs without operation plans for the specified day
   *         content:
   *           application/json:
   *             schema:
   *               type: object
   *               properties:
   *                 day:
   *                   type: integer
   *                   example: 17
   *                 month:
   *                   type: integer
   *                   example: 12
   *                 year:
   *                   type: integer
   *                   example: 2025
   *                 vvnIds:
   *                   type: array
   *                   description: Array of VVN IDs that need operation plans for this day
   *                   items:
   *                     type: string
   *                   example: ["VVN-001", "VVN-002", "VVN-003"]
   *       400:
   *         description: Invalid request parameters
   *       401:
   *         description: Unauthorized
   *       403:
   *         description: Forbidden
   *       500:
   *         description: Internal server error
   */
  route.get(
    '/without-plan/day',
    isAuth,
    authorize([Role.LogisticsOperator, Role.Admin]),
    (req, res, next) => ctrl.getVVNsWithoutOperationPlanByDay(req as AuthenticatedRequest, res, next)
  );

  /**
   * @openapi
   * /vvns/regenerate-plans:
   *   post:
   *     tags:
   *       - VVNs
   *     summary: Regenerate all Operation Plans for a specific day
   *     description: |
   *       Deletes all existing operation plans for the specified day and regenerates them
   *       by calling the DockingSchedule API with the selected algorithm. This is used for US 4.1.5.
   *       
   *       Automatically fetches all VVNs scheduled for the specified day and generates
   *       optimized operation plans for them.
   *       
   *       **WARNING:** This will DELETE all existing plans for that day before creating new ones.
   *       
   *       Supported algorithms:
   *       - **greedy**: Fast heuristic algorithm
   *       - **bruteforce**: Exhaustive search (optimal but slow, only for small instances)
   *       - **genetic**: Genetic algorithm with evolutionary computation
   *       - **auto**: Automatically selects the best algorithm based on problem size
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
   *             properties:
   *               day:
   *                 type: integer
   *                 minimum: 1
   *                 maximum: 31
   *                 example: 5
   *               month:
   *                 type: integer
   *                 minimum: 1
   *                 maximum: 12
   *                 example: 1
   *               year:
   *                 type: integer
   *                 minimum: 2025
   *                 example: 2026
   *               author:
   *                 type: string
   *                 example: "logistics-officer-123"
   *               algorithm:
   *                 type: string
   *                 enum: [greedy, bruteforce, genetic, auto]
   *                 example: "auto"
   *               dockId:
   *                 type: string
   *                 description: Optional dock ID to use (defaults to 'D00001')
   *                 example: "D00001"
   *               craneCount:
   *                 type: integer
   *                 minimum: 1
   *                 description: Optional number of cranes available (defaults to 2)
   *                 example: 2
   *               availableStaffCount:
   *                 type: integer
   *                 minimum: 1
   *                 description: Optional number of staff available (defaults to 2)
   *                 example: 2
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
   *                   example: "Plans regenerated successfully"
   *                 day:
   *                   type: integer
   *                   example: 5
   *                 month:
   *                   type: integer
   *                   example: 1
   *                 year:
   *                   type: integer
   *                   example: 2026
   *                 regeneratedPlans:
   *                   type: array
   *                   items:
   *                     type: object
   *       400:
   *         description: Invalid request parameters
   *       401:
   *         description: Unauthorized
   *       403:
   *         description: Forbidden
   *       500:
   *         description: Internal server error
   */
  route.post(
    '/regenerate-plans',
    isAuth,
    authorize([Role.LogisticsOperator, Role.Admin]),
    (req, res, next) => ctrl.regeneratePlansForDay(req as AuthenticatedRequest, res, next)
  );
};
/**
 * Data Transfer Object for Vessel Visit Notification
 */
export interface IVVNDTO {
  vvnId: string;
  imo: string;
  vesselName?: string;
  expectedArrivalDate?: Date;
  expectedDepartureDate?: Date;
  status?: string;
  [key: string]: any; // Allow additional properties
}

