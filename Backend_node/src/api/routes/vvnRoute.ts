import { Router } from 'express';
import { Container } from 'typedi';
import { isAuth, authorize, Role } from '../middlewares/index.js';
import type { AuthenticatedRequest } from '../middlewares/index.js';
import type IVVNController from '../../controllers/IControllers/IVVNController.js';

const route = Router();

export default (app: Router) => {
  app.use('/vvns', route);

  const ctrl = Container.get('VVNController') as IVVNController;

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
   * /vvns/day:
   *   get:
   *     tags:
   *       - VVNs
   *     summary: Get VVNs for a specific day
   *     description: |
   *       Returns a list of Vessel Visit Notifications scheduled for a specific day.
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
   *         description: List of VVNs for the specified day
   *         content:
   *           application/json:
   *             schema:
   *               type: array
   *               items:
   *                 type: object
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
    '/day',
    isAuth,
    authorize([Role.LogisticsOperator, Role.Admin]),
    (req, res, next) => ctrl.getVVNsByDay(req as AuthenticatedRequest, res, next)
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
};
import { Result } from "../../core/logic/Result.js";
import type { IVVNDTO } from "../../dto/IVVNDTO.js";

/**
 * Service interface for VVN (Vessel Visit Notification) operations.
 */
export default interface IVVNService {
  /**
   * Gets all VVNs from the main backend API.
   * @returns Result containing array of all VVN DTOs.
   */
  getAllVVNs(): Promise<Result<IVVNDTO[]>>;

  /**
   * Gets VVNs for a specific day.
   * @param day - Day of month (1-31).
   * @param month - Month (1-12).
   * @param year - Year (e.g., 2025).
   * @returns Result containing array of VVN DTOs for that day.
   */
  getVVNsByDay(day: number, month: number, year: number): Promise<Result<IVVNDTO[]>>;

  /**
   * Gets all VVN IDs that do NOT have an Operation Plan.
   * @returns Result containing array of vvnIds without operation plans.
   */
  getVVNsWithoutOperationPlan(): Promise<Result<string[]>>;

  /**
   * Gets VVN IDs that do NOT have an Operation Plan for a specific day.
   * @param day - Day of month (1-31).
   * @param month - Month (1-12).
   * @param year - Year (e.g., 2025).
   * @returns Result containing array of vvnIds without operation plans for that day.
   */
  getVVNsWithoutOperationPlanByDay(day: number, month: number, year: number): Promise<Result<string[]>>;
}

