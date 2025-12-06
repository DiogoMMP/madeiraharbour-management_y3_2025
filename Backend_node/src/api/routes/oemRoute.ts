import { Router } from 'express';
import type { Response } from 'express';
import { isAuth, authorize, Role } from '../middlewares/index.js';
import type { AuthenticatedRequest } from '../middlewares/index.js';

const route = Router();

/**
 * OEM Routes - Operations & Execution Management
 *
 * These routes demonstrate the authentication and authorization integration
 * with the main API following IAM-based RBAC/ABAC approach.
 */
export default (app: Router) => {
  app.use('/oem', route);

  /**
   * @openapi
   * /oem/health:
   *   get:
   *     tags:
   *       - OEM
   *     summary: Health check endpoint
   *     description: Returns the health status of the OEM module
   *     security: []
   *     responses:
   *       200:
   *         description: OEM module is healthy
   *         content:
   *           application/json:
   *             schema:
   *               type: object
   *               properties:
   *                 status:
   *                   type: string
   *                   example: healthy
   *                 module:
   *                   type: string
   *                   example: OEM
   *                 timestamp:
   *                   type: string
   *                   format: date-time
   */
  route.get('/health', (req, res: Response) => {
    res.json({
      status: 'healthy',
      module: 'Operations & Execution Management (OEM)',
      timestamp: new Date().toISOString(),
    });
  });

  /**
   * @openapi
   * /oem/me:
   *   get:
   *     tags:
   *       - OEM
   *     summary: Get current authenticated user
   *     description: Returns the current user information from the authentication context
   *     security:
   *       - cookieAuth: []
   *     responses:
   *       200:
   *         description: Current user information
   *         content:
   *           application/json:
   *             schema:
   *               type: object
   *               properties:
   *                 id:
   *                   type: string
   *                 name:
   *                   type: string
   *                 role:
   *                   type: string
   *                 locale:
   *                   type: string
   *       401:
   *         description: Unauthorized - User not authenticated
   *         content:
   *           application/json:
   *             schema:
   *               $ref: '#/components/schemas/Error'
   */
  route.get('/me', isAuth, (req: AuthenticatedRequest, res: Response) => {
    res.json({
      message: 'Authenticated user from OEM module',
      user: req.currentUser,
    });
  });
};

