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
   *     security:
   *       - bearerAuth: []
   *     parameters:
   *       - in: query
   *         name: day
   *         required: true
   *         schema:
   *           type: integer
   *           minimum: 1
   *           maximum: 31
   *         description: Day of month
   *       - in: query
   *         name: month
   *         required: true
   *         schema:
   *           type: integer
   *           minimum: 1
   *           maximum: 12
   *         description: Month
   *       - in: query
   *         name: year
   *         required: true
   *         schema:
   *           type: integer
   *           minimum: 1900
   *         description: Year
   *     responses:
   *       200:
   *         description: List of VVN IDs without operation plans for the specified day
   *       400:
   *         description: Invalid query parameters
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
   * /vvns/cleanup-plans:
   *   post:
   *     tags:
   *       - VVNs
   *     summary: Check and cleanup operation plans for a specific day and dock
   *     description: |
   *       Checks if the number of VVNs for a specific day and dock is greater than the number of VVNs without operation plans.
   *       If true (indicating incomplete planning), deletes all operation plans for that day and dock to allow regeneration.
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
   *               - dockId
   *             properties:
   *               day:
   *                 type: integer
   *                 minimum: 1
   *                 maximum: 31
   *                 example: 30
   *               month:
   *                 type: integer
   *                 minimum: 1
   *                 maximum: 12
   *                 example: 12
   *               year:
   *                 type: integer
   *                 minimum: 1900
   *                 example: 2025
   *               dockId:
   *                 type: string
   *                 example: "D-12345"
   *     responses:
   *       200:
   *         description: Cleanup result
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
   *                 dockId:
   *                   type: string
   *                 deleted:
   *                   type: integer
   *                   description: Number of operation plans deleted
   *                 message:
   *                   type: string
   *                   description: Description of the cleanup action
   *       400:
   *         description: Invalid request body
   *       401:
   *         description: Unauthorized
   *       403:
   *         description: Forbidden
   *       500:
   *         description: Internal server error
   */
  route.post(
    '/cleanup-plans',
    isAuth,
    authorize([Role.LogisticsOperator, Role.Admin]),
    async (req, res, next) => {
      try {
        await ctrl.checkAndCleanupOperationPlans(req as AuthenticatedRequest, res, next);
      } catch (error) {
        next(error);
      }
    }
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
