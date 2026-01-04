import { Router } from 'express';
import { Container } from 'typedi';
import { isAuth, authorize, Role } from '../middlewares/index.js';
import type { AuthenticatedRequest } from '../middlewares/index.js';
import type IComplementaryTaskRecordController from '../../controllers/IControllers/IComplementaryTaskRecordController.js';

const route = Router();

export default (app: Router) => {
  app.use('/complementary-tasks', route);

  const ctrl = Container.get('ComplementaryTaskRecordController') as IComplementaryTaskRecordController;

  /**
   * @openapi
   * /complementary-tasks:
   *   post:
   *     tags:
   *       - ComplementaryTasks
   *     summary: Create a new complementary task
   *     description: |
   *       Creates a new complementary task record for a vessel visit execution.
   *       Tasks can run in Parallel with cargo operations or Blocking (suspending cargo operations).
   *     security:
   *       - bearerAuth: []
   *     requestBody:
   *       required: true
   *       content:
   *         application/json:
   *           schema:
   *             type: object
   *             required:
   *               - taskCategoryId
   *               - vveId
   *               - createdBy
   *               - assignedStaff
   *               - startTime
   *               - executionMode
   *             properties:
   *               taskCategoryId:
   *                 type: string
   *                 example: TC-2025-00001
   *               vveId:
   *                 type: string
   *                 example: VVE-2025-00042
   *               createdBy:
   *                 type: string
   *                 example: operator-123
   *               assignedStaff:
   *                 type: array
   *                 items:
   *                   type: string
   *                 example: ["staff-1", "staff-2"]
   *               startTime:
   *                 type: string
   *                 format: date-time
   *                 example: "2025-12-30T10:00:00Z"
   *               executionMode:
   *                 type: string
   *                 enum: [Parallel, Blocking]
   *                 example: Blocking
   *               notes:
   *                 type: string
   *                 example: "Safety inspection before loading"
   *     responses:
   *       201:
   *         description: Task created successfully
   *       400:
   *         description: Invalid input
   *       401:
   *         description: Unauthorized
   *       403:
   *         description: Forbidden
   */
  route.post(
    '/',
    isAuth,
    authorize([Role.LogisticsOperator, Role.Admin]),
    (req, res, next) => ctrl.createTask(req as AuthenticatedRequest, res, next)
  );

  /**
   * @openapi
   * /complementary-tasks:
   *   get:
   *     tags:
   *       - ComplementaryTasks
   *     summary: Get all complementary tasks
   *     description: Returns all complementary task records with optional filtering
   *     security:
   *       - bearerAuth: []
   *     parameters:
   *       - name: status
   *         in: query
   *         schema:
   *           type: string
   *           enum: [Scheduled, InProgress, Completed, Cancelled, Suspended]
   *         description: Filter by status
   *       - name: vveId
   *         in: query
   *         schema:
   *           type: string
   *         description: Filter by VVE ID
   *       - name: categoryId
   *         in: query
   *         schema:
   *           type: string
   *         description: Filter by category ID
   *     responses:
   *       200:
   *         description: List of tasks
   *       401:
   *         description: Unauthorized
   *       403:
   *         description: Forbidden
   */
  route.get(
    '/',
    isAuth,
    authorize([Role.LogisticsOperator, Role.Admin]),
    (req, res, next) => ctrl.getAllTasks(req as AuthenticatedRequest, res, next)
  );

  /**
   * @openapi
   * /complementary-tasks/blocking/active:
   *   get:
   *     tags:
   *       - ComplementaryTasks
   *     summary: Get active blocking tasks
   *     description: Returns all tasks that are currently blocking cargo operations
   *     security:
   *       - bearerAuth: []
   *     parameters:
   *       - name: vveId
   *         in: query
   *         schema:
   *           type: string
   *         description: Filter by VVE ID
   *     responses:
   *       200:
   *         description: List of active blocking tasks
   *       401:
   *         description: Unauthorized
   *       403:
   *         description: Forbidden
   */
  route.get(
    '/blocking/active',
    isAuth,
    authorize([Role.LogisticsOperator, Role.Admin]),
    (req, res, next) => ctrl.getActiveBlockingTasks(req as AuthenticatedRequest, res, next)
  );

  /**
   * @openapi
   * /complementary-tasks/{id}:
   *   get:
   *     tags:
   *       - ComplementaryTasks
   *     summary: Get task by ID
   *     description: Returns a specific complementary task by ID
   *     security:
   *       - bearerAuth: []
   *     parameters:
   *       - name: id
   *         in: path
   *         required: true
   *         schema:
   *           type: string
   *         example: TR-2025-00001
   *     responses:
   *       200:
   *         description: Task details
   *       404:
   *         description: Task not found
   *       401:
   *         description: Unauthorized
   *       403:
   *         description: Forbidden
   */
  route.get(
    '/:id',
    isAuth,
    authorize([Role.LogisticsOperator, Role.Admin]),
    (req, res, next) => ctrl.getTaskById(req as AuthenticatedRequest, res, next)
  );

  /**
   * @openapi
   * /complementary-tasks/vve/{vveId}:
   *   get:
   *     tags:
   *       - ComplementaryTasks
   *     summary: Get tasks by VVE
   *     description: Returns all complementary tasks for a specific vessel visit execution
   *     security:
   *       - bearerAuth: []
   *     parameters:
   *       - name: vveId
   *         in: path
   *         required: true
   *         schema:
   *           type: string
   *         example: VVE-2025-00042
   *     responses:
   *       200:
   *         description: List of tasks for the VVE
   *       401:
   *         description: Unauthorized
   *       403:
   *         description: Forbidden
   */
  route.get(
    '/vve/:vveId',
    isAuth,
    authorize([Role.LogisticsOperator, Role.Admin]),
    (req, res, next) => ctrl.getTasksByVVE(req as AuthenticatedRequest, res, next)
  );

  /**
   * @openapi
   * /complementary-tasks/category/{categoryId}:
   *   get:
   *     tags:
   *       - ComplementaryTasks
   *     summary: Get tasks by category
   *     description: Returns all complementary tasks for a specific category
   *     security:
   *       - bearerAuth: []
   *     parameters:
   *       - name: categoryId
   *         in: path
   *         required: true
   *         schema:
   *           type: string
   *         example: TC-2025-00001
   *     responses:
   *       200:
   *         description: List of tasks for the category
   *       401:
   *         description: Unauthorized
   *       403:
   *         description: Forbidden
   */
  route.get(
    '/category/:categoryId',
    isAuth,
    authorize([Role.LogisticsOperator, Role.Admin]),
    (req, res, next) => ctrl.getTasksByCategory(req as AuthenticatedRequest, res, next)
  );

  /**
   * @openapi
   * /complementary-tasks/{id}:
   *   put:
   *     tags:
   *       - ComplementaryTasks
   *     summary: Update task
   *     description: Updates a complementary task (assigned staff, notes)
   *     security:
   *       - bearerAuth: []
   *     parameters:
   *       - name: id
   *         in: path
   *         required: true
   *         schema:
   *           type: string
   *         example: TR-2025-00001
   *     requestBody:
   *       required: true
   *       content:
   *         application/json:
   *           schema:
   *             type: object
   *             properties:
   *               assignedStaff:
   *                 type: array
   *                 items:
   *                   type: string
   *                 example: ["staff-1", "staff-3"]
   *               notes:
   *                 type: string
   *                 example: "Updated inspection notes"
   *     responses:
   *       200:
   *         description: Task updated successfully
   *       400:
   *         description: Invalid input
   *       404:
   *         description: Task not found
   *       401:
   *         description: Unauthorized
   *       403:
   *         description: Forbidden
   */
  route.put(
    '/:id',
    isAuth,
    authorize([Role.LogisticsOperator, Role.Admin]),
    (req, res, next) => ctrl.updateTask(req as AuthenticatedRequest, res, next)
  );

  /**
   * @openapi
   * /complementary-tasks/{id}/status:
   *   patch:
   *     tags:
   *       - ComplementaryTasks
   *     summary: Update task status
   *     description: Updates the status of a complementary task
   *     security:
   *       - bearerAuth: []
   *     parameters:
   *       - name: id
   *         in: path
   *         required: true
   *         schema:
   *           type: string
   *         example: TR-2025-00001
   *     requestBody:
   *       required: true
   *       content:
   *         application/json:
   *           schema:
   *             type: object
   *             required:
   *               - status
   *             properties:
   *               status:
   *                 type: string
   *                 enum: [Scheduled, InProgress, Completed, Cancelled, Suspended]
   *                 example: Completed
   *               endTime:
   *                 type: string
   *                 format: date-time
   *                 description: Required when status is Completed
   *                 example: "2025-12-30T12:00:00Z"
   *     responses:
   *       200:
   *         description: Status updated successfully
   *       400:
   *         description: Invalid status transition
   *       404:
   *         description: Task not found
   *       401:
   *         description: Unauthorized
   *       403:
   *         description: Forbidden
   */
  route.patch(
    '/:id/status',
    isAuth,
    authorize([Role.LogisticsOperator, Role.Admin]),
    (req, res, next) => ctrl.updateTaskStatus(req as AuthenticatedRequest, res, next)
  );

  /**
   * @openapi
   * /complementary-tasks/{id}/cancel:
   *   post:
   *     tags:
   *       - ComplementaryTasks
   *     summary: Cancel a task
   *     description: Cancels a complementary task by changing its status to Cancelled
   *     security:
   *       - bearerAuth: []
   *     parameters:
   *       - name: id
   *         in: path
   *         required: true
   *         schema:
   *           type: string
   *         example: TR-2025-00001
   *     responses:
   *       200:
   *         description: Task cancelled successfully
   *       404:
   *         description: Task not found
   *       401:
   *         description: Unauthorized
   *       403:
   *         description: Forbidden
   */
  route.post(
    '/:id/cancel',
    isAuth,
    authorize([Role.LogisticsOperator, Role.Admin]),
    (req, res, next) => ctrl.cancelTask(req as AuthenticatedRequest, res, next)
  );

  /**
   * @openapi
   * /complementary-tasks/{id}:
   *   delete:
   *     tags:
   *       - ComplementaryTasks
   *     summary: Delete task
   *     description: Deletes a complementary task
   *     security:
   *       - bearerAuth: []
   *     parameters:
   *       - name: id
   *         in: path
   *         required: true
   *         schema:
   *           type: string
   *         example: TR-2025-00001
   *     responses:
   *       200:
   *         description: Task deleted successfully
   *       404:
   *         description: Task not found
   *       401:
   *         description: Unauthorized
   *       403:
   *         description: Forbidden
   */
  route.delete(
    '/:id',
    isAuth,
    authorize([Role.LogisticsOperator, Role.Admin]),
    (req, res, next) => ctrl.deleteTask(req as AuthenticatedRequest, res, next)
  );
};

