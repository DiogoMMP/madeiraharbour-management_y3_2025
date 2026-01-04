import { Router } from 'express';
import { Container } from 'typedi';
import { isAuth, authorize, Role } from '../middlewares/index.js';
import type { AuthenticatedRequest } from '../middlewares/index.js';
import IncidentController from '../../controllers/IncidentController.js';

const route = Router();

/**
 * @openapi
 * components:
 *   schemas:
 *     Incident:
 *       type: object
 *       required: [id, incidentTypeId, startTime, creatorId, severity, status]
 *       properties:
 *         id:
 *           type: string
 *           description: Domain ID for the incident (e.g., INC-2025-12345)
 *           example: INC-2025-12345
 *         incidentTypeId:
 *           type: string
 *           description: Reference to an Incident Type (T-INC###)
 *           example: T-INC001
 *         startTime:
 *           type: string
 *           format: date-time
 *           description: Incident start time
 *           example: "2025-12-28T10:00:00Z"
 *         endTime:
 *           type: string
 *           format: date-time
 *           description: Incident end time (when resolved)
 *           example: "2025-12-28T12:00:00Z"
 *         severity:
 *           type: string
 *           enum: [Minor, Major, Critical]
 *           example: Minor
 *         description:
 *           type: string
 *           description: Detailed textual description of the incident
 *         creatorId:
 *           type: string
 *           description: ID of the user who created the incident
 *           example: user123
 *         affectedVves:
 *           type: array
 *           items:
 *             type: string
 *           description: List of VVE ids affected (strings like 'ano-apram-VVE00000')
 *         duration:
 *           type: integer
 *           description: Duration in minutes (computed when resolved)
 *         status:
 *           type: string
 *           enum: [Active, Resolved]
 *           example: Active
 *     IncidentCreateRequest:
 *       type: object
 *       required: [incidentTypeId, startTime]
 *       properties:
 *         incidentTypeId:
 *           type: string
 *         startTime:
 *           type: string
 *           format: date-time
 *         endTime:
 *           type: string
 *           format: date-time
 *         severity:
 *           type: string
 *           enum: [Minor, Major, Critical]
 *         description:
 *           type: string
 *         affectedVves:
 *           type: array
 *           items:
 *             type: string
 */

export default (app: Router) => {
  app.use('/incidents', route);

  const ctrl = Container.get(IncidentController);

  /**
   * @openapi
   * /incidents:
   *   get:
   *     tags:
   *       - Incidents
   *     summary: Get all incidents
   *     description: Returns all incidents.
   *     security:
   *       - bearerAuth: []
   *     responses:
   *       200:
   *         description: List of incidents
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
   *                     $ref: '#/components/schemas/Incident'
   *       401:
   *         description: Unauthorized
   *       403:
   *         description: Forbidden
   */
  route.get('/', isAuth, authorize([Role.LogisticsOperator, Role.Admin]), (req: AuthenticatedRequest, res, next) => ctrl.getAllIncidents(req, res, next));

  // Individual filter routes (all kept in this file as requested)
  /**
   * @openapi
   * /incidents/date-range:
   *   get:
   *     tags: [Incidents]
   *     summary: Get incidents filtered by start/end date range
   *     parameters:
   *       - name: start
   *         in: query
   *         required: true
   *         schema:
   *           type: string
   *           format: date-time
   *       - name: end
   *         in: query
   *         required: true
   *         schema:
   *           type: string
   *           format: date-time
   *     responses:
   *       200:
   *         description: List of incidents in the date range
   */
  route.get('/date-range', isAuth, authorize([Role.LogisticsOperator, Role.Admin]), (req: AuthenticatedRequest, res, next) => ctrl.getByDateRange(req, res, next));

  /**
   * @openapi
   * /incidents/severity:
   *   get:
   *     tags: [Incidents]
   *     summary: Get incidents filtered by severity
   *     parameters:
   *       - name: severity
   *         in: query
   *         required: true
   *         schema:
   *           type: string
   *           enum: [Minor, Major, Critical]
   *     responses:
   *       200:
   *         description: List of incidents with the given severity
   */
  route.get('/severity', isAuth, authorize([Role.LogisticsOperator, Role.Admin]), (req: AuthenticatedRequest, res, next) => ctrl.getBySeverity(req, res, next));

  /**
   * @openapi
   * /incidents/status:
   *   get:
   *     tags: [Incidents]
   *     summary: Get incidents filtered by status (Active or Resolved)
   *     parameters:
   *       - name: status
   *         in: query
   *         required: true
   *         schema:
   *           type: string
   *           enum: [Active, Resolved]
   *     responses:
   *       200:
   *         description: List of incidents for the given status
   */
  route.get('/status', isAuth, authorize([Role.LogisticsOperator, Role.Admin]), (req: AuthenticatedRequest, res, next) => ctrl.getByStatus(req, res, next));

  /**
   * @openapi
   * /incidents/type:
   *   get:
   *     tags: [Incidents]
   *     summary: Get incidents filtered by incidentTypeId
   *     parameters:
   *       - name: incidentTypeId
   *         in: query
   *         required: true
   *         schema:
   *           type: string
   *     responses:
   *       200:
   *         description: List of incidents for the given incident type
   */
  route.get('/type', isAuth, authorize([Role.LogisticsOperator, Role.Admin]), (req: AuthenticatedRequest, res, next) => ctrl.getByType(req, res, next));

  /**
   * @openapi
   * /incidents:
   *   post:
   *     tags:
   *       - Incidents
   *     summary: Create a new incident
   *     description: |
   *       Creates an incident. The server will derive creatorId from the authenticated token when possible.
   *     security:
   *       - bearerAuth: []
   *     requestBody:
   *       required: true
   *       content:
   *         application/json:
   *           schema:
   *             $ref: '#/components/schemas/IncidentCreateRequest'
   *     responses:
   *       201:
   *         description: Incident created
   *         content:
   *           application/json:
   *             schema:
   *               type: object
   *               properties:
   *                 message:
   *                   type: string
   *                 data:
   *                   $ref: '#/components/schemas/Incident'
   *       400:
   *         description: Bad Request
   *       401:
   *         description: Unauthorized
   *       403:
   *         description: Forbidden
   */
  route.post(
    '/',
    isAuth,
    authorize([Role.LogisticsOperator, Role.Admin]),
    (req: AuthenticatedRequest, res, next) => ctrl.createIncident(req, res, next)
  );

  /**
   * @openapi
   * /incidents/{id}:
   *   put:
   *     tags:
   *       - Incidents
   *     summary: Update an existing incident by id
   *     description: Update an incident by providing its DTO; the incident domain id must be provided in the path parameter
   *     security:
   *       - bearerAuth: []
   *     parameters:
   *       - name: id
   *         in: path
   *         required: true
   *         schema:
   *           type: string
   *         description: The domain id of the incident to update (e.g., INC-2025-12345)
   *     requestBody:
   *       required: true
   *       content:
   *         application/json:
   *           schema:
   *             $ref: '#/components/schemas/Incident'
   *     responses:
   *       200:
   *         description: Incident updated
   *         content:
   *           application/json:
   *             schema:
   *               type: object
   *               properties:
   *                 message:
   *                   type: string
   *                 data:
   *                   $ref: '#/components/schemas/Incident'
   *       400:
   *         description: Bad Request
   *       401:
   *         description: Unauthorized
   *       403:
   *         description: Forbidden
   *       404:
   *         description: Incident not found
   */
  route.put('/:id', isAuth, authorize([Role.LogisticsOperator, Role.Admin]), (req: AuthenticatedRequest, res, next) => ctrl.updateIncident(req, res, next));

  /**
   * @openapi
   * /incidents/{id}:
   *   get:
   *     tags:
   *       - Incidents
   *     summary: Get an incident by id
   *     security:
   *       - bearerAuth: []
   *     parameters:
   *       - name: id
   *         in: path
   *         required: true
   *         schema:
   *           type: string
   *         description: The domain id of the incident
   *         example: INC-2025-12345
   *     responses:
   *       200:
   *         description: Incident found
   *         content:
   *           application/json:
   *             schema:
   *               $ref: '#/components/schemas/Incident'
   *       404:
   *         description: Incident not found
   *       401:
   *         description: Unauthorized
   *       403:
   *         description: Forbidden
   */
  route.get('/:id', isAuth, authorize([Role.LogisticsOperator, Role.Admin]), (req: AuthenticatedRequest, res, next) => ctrl.getIncidentById(req, res, next));

  /**
   * @openapi
   * /incidents/{id}:
   *   delete:
   *     tags:
   *       - Incidents
   *     summary: Delete an incident by id
   *     security:
   *       - bearerAuth: []
   *     parameters:
   *       - name: id
   *         in: path
   *         required: true
   *         schema:
   *           type: string
   *         description: The domain id of the incident to delete
   *         example: INC-2025-12345
   *     responses:
   *       200:
   *         description: Incident deleted
   *       404:
   *         description: Incident not found
   *       401:
   *         description: Unauthorized
   *       403:
   *         description: Forbidden
   */
  route.delete('/:id', isAuth, authorize([Role.LogisticsOperator, Role.Admin]), (req: AuthenticatedRequest, res, next) => ctrl.deleteIncident(req, res, next));

  /**
   * @openapi
   * /incidents/vve:
   *   get:
   *     tags: [Incidents]
   *     summary: Get incidents filtered by VVE domain id
   *     parameters:
   *       - name: vveId
   *         in: query
   *         required: true
   *         schema:
   *           type: string
   *     responses:
   *       200:
   *         description: List of incidents for the VVE
   */
  route.get('/vve', isAuth, authorize([Role.LogisticsOperator, Role.Admin]), (req: AuthenticatedRequest, res, next) => ctrl.getByVve(req, res, next));
};
