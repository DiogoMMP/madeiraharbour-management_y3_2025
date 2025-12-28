import express, { type Request, type Response, type NextFunction } from 'express';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import swaggerUi from 'swagger-ui-express';
import swaggerJsdoc from 'swagger-jsdoc';
import routes from '../api/index.js';
import config from '../config/index.js';

export default ({ app }: { app: express.Application }) => {
  /**
   * @openapi
   * /status:
   *  get:
   *    tags:
   *    - System
   *    description: Responds if the app is up and running
   *  responses:
   *    200:
   *      description: App is up
   */
  app.get('/status', (req, res) => {
    res.status(200).end();
  });
  app.head('/status', (req, res) => {
    res.status(200).end();
  });

  app.enable('trust proxy');

  // Configure CORS to allow credentials (cookies) from frontend and main API
  app.use(cors({
    origin: [
      'http://localhost:4200',
      'https://localhost:4200',
      'http://localhost:5137',
      'https://localhost:7166',
      process.env.FRONTEND_URL || 'http://localhost:4200',
    ].filter(Boolean),
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'Cookie'],
  }));

  // Parse cookies for authentication middleware
  app.use(cookieParser());
  app.use(express.json());

  const isLocalDevelopment = process.env.NODE_ENV === 'development';

  // ============================================================
  // Tag the browser session as coming from Swagger by setting a cookie on Swagger asset requests
  // ============================================================
  if (isLocalDevelopment) {
    app.use((req, res, next) => {
      if (req.path.toLowerCase().startsWith('/docs')) {
        res.cookie('from-swagger', '1', {
          httpOnly: false,
          secure: req.secure,
          sameSite: 'lax',
          path: '/'
        });
      }
      next();
    });
  }

  // ============================================================
  // 🟢 SWAGGER CONFIGURATION (mimics C# Program.cs behavior)
  // ============================================================

  const options = {
    definition: {
      openapi: '3.0.0',
      info: {
        title: 'Operations & Execution Management (OEM) API',
        version: '1.0.0',
        description: `
Operations & Execution Management (OEM) Module API Documentation.

This module is an independent back-end service following architectural good practices:
- REST-based API with CRUD operations on all managed business concepts
- Inter-module communication via REST API calls (no direct database access)
- Authentication and authorization integrated with IAM-based RBAC/ABAC approach

**Authentication**:
${isLocalDevelopment ? `
🔓 **Local Development Mode**: Swagger UI auto-authenticates requests.
- API calls from Swagger "Try it out" are automatically authenticated with a dev user
- Direct API calls (curl, Postman) STILL REQUIRE proper authentication
- This matches the behavior of the C# backend's Swagger integration
` : `
🔒 **Production Mode**: Authentication is REQUIRED.
- Cookie-based authentication via the main API
- Users must be authenticated through the main API's Google Sign-In flow
`}
        `,
      },
      servers: [
        {
          url: `http://localhost:${config.port}${config.api.prefix}`,
          description: 'Local development server',
        },
      ],
      components: {
        securitySchemes: {
          bearerAuth: {
            type: 'http',
            scheme: 'bearer',
            bearerFormat: 'JWT',
            description: 'JWT Bearer token authentication',
          },
          cookieAuth: {
            type: 'apiKey',
            in: 'cookie',
            name: 'user-id',
            description: 'Cookie-based authentication via main API',
          },
        },
        schemas: {
          Error: {
            type: 'object',
            properties: {
              status: { type: 'number' },
              error: { type: 'string' },
              message: { type: 'string' },
            },
          },
        },
      },
      // Keep security defined - but we'll bypass it for Swagger in middleware
      security: [
        { bearerAuth: [] },
      ],
    },

    apis: ['./src/api/**/*.ts', './src/loaders/express.ts'],
  };

  const specs = swaggerJsdoc(options);

  // Swagger UI options
  const swaggerOptions = {
    explorer: true,
    swaggerOptions: {
      persistAuthorization: true,
      displayRequestDuration: true,
      filter: true,
      tryItOutEnabled: true,
    },
  };

  app.use('/docs', swaggerUi.serve, swaggerUi.setup(specs, swaggerOptions));
  // ============================================================

  // ============================================================
  // 🟡 SWAGGER AUTO-AUTHENTICATION (mimics C# Program.cs)
  // In Development, auto-authenticate API requests initiated from Swagger UI
  // This MUST be applied to /api routes BEFORE loading the routes
  // ============================================================
  if (isLocalDevelopment) {
    app.use(config.api.prefix, (req: any, res, next) => {
      // Helper: Check if request came from Swagger UI (via Referer header)
      const referer = req.headers['referer'] || '';
      const isFromSwaggerReferer = referer.toLowerCase().includes('/docs');

      // Helper: Check if Swagger cookie is present
      const hasSwaggerCookie = req.cookies && req.cookies['from-swagger'];

      // Helper: Check if there's a real user session cookie
      const hasUserIdCookie = req.cookies && req.cookies['user-id'];

      // For API calls from Swagger UI, inject a dev user BEFORE isAuth middleware runs
      // BUT ONLY if there's no real user-id cookie present (to avoid overriding real users)
      if ((isFromSwaggerReferer || hasSwaggerCookie) && !hasUserIdCookie) {
        // Check if user is already authenticated
        if (!req.currentUser || !req.currentUser.id) {
          // Inject a dev user matching the AuthUser interface that isAuth expects
          req.currentUser = {
            id: 'swagger-dev',
            name: 'Swagger Dev',
            role: 'Admin', // Primary role for authorize checks
            locale: 'en',
            isActive: true
          };

          console.log('[DEV] Swagger auto-auth: Injected dev user for', req.method, req.originalUrl);
        }
      }

      next();
    });
  }
  // ============================================================

  // Load API routes (isAuth middleware will run AFTER the auto-auth above)
  app.use(config.api.prefix, routes());

  /// catch 404 and forward to error handler
  app.use((req, res, next) => {
    const err: any = new Error('Not Found');
    err['status'] = 404;
    next(err);
  });

  /// error handlers
  app.use((err: any, req: Request, res: Response, next: NextFunction) => {
    if (err.name === 'UnauthorizedError') {
      return res
        .status(err.status)
        .send({ message: err.message })
        .end();
    }
    return next(err);
  });

  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  app.use((err: any, req: Request, res: Response, _next: NextFunction) => {
    res.status(err.status || 500);
    res.json({
      errors: {
        message: err.message,
      },
    });
  });
};
