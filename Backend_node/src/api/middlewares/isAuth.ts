import type { Request, Response, NextFunction } from 'express';
import Logger from '../../loaders/logger.js';
import config from '../../config/index.js';

/**
 * User information extracted from the authentication service.
 */
export interface AuthUser {
    id: string;
    name: string;
    role: string;
    locale?: string;
    isActive?: boolean;
}

/**
 * Extended Express Request with authenticated user information.
 */
export interface AuthenticatedRequest extends Request {
    currentUser?: AuthUser;
}

/**
 * Authentication middleware that validates the user-id cookie against the main API.
 * This follows the same approach as the C# CookieUserAuthenticationHandler.
 *
 * The middleware:
 * 1. Reads the "user-id" cookie from the request
 * 2. Calls the main API's /api/me endpoint to validate the session
 * 3. Attaches the user information to the request object
 *
 * Inter-module communication occurs via REST API calls - no direct database access.
 */
const isAuth = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
        // In development, if Swagger auto-auth already set currentUser, skip validation
        if (process.env.NODE_ENV === 'development' && req.currentUser && req.currentUser.id) {
            Logger.debug(`[DEV] Swagger auto-auth: User already authenticated as ${req.currentUser.id}`);
            next();
            return;
        }

        const userId = req.cookies?.['user-id'];

        if (!userId) {
            Logger.debug('No user-id cookie found');
            res.status(401).json({ status: 401, error: 'Unauthorized', message: 'No authentication token provided' });
            return;
        }

        // Call the main API to validate the user session
        const mainApiUrl = config.mainApi?.baseUrl || 'http://localhost:5137';
        const meEndpoint = `${mainApiUrl}/api/me`;

        Logger.debug(`Validating user session against ${meEndpoint}`);

        const response = await fetch(meEndpoint, {
            method: 'GET',
            headers: {
                'Content-Type': 'application/json',
                'Cookie': `user-id=${userId}`,
            },
            credentials: 'include',
        });

        if (!response.ok) {
            Logger.debug(`Authentication failed: ${response.status}`);
            res.status(401).json({ status: 401, error: 'Unauthorized', message: 'Invalid or expired session' });
            return;
        }

        const user = await response.json() as AuthUser;

        if (!user || !user.id) {
            Logger.debug('Invalid user response from auth service');
            res.status(401).json({ status: 401, error: 'Unauthorized', message: 'Invalid user session' });
            return;
        }

        // Check if user is active
        if (user.isActive === false) {
            Logger.debug(`User ${user.id} is not active`);
            res.status(403).json({ status: 403, error: 'Forbidden', message: 'User account is not active' });
            return;
        }

        // Attach user to request for use in controllers
        req.currentUser = user;
        Logger.debug(`User authenticated: ${user.id} with role ${user.role}`);

        next();
    } catch (error) {
        Logger.error('Authentication error:', error);
        res.status(500).json({ status: 500, error: 'Internal Server Error', message: 'Authentication service unavailable' });
        return;
    }
};

export default isAuth;

