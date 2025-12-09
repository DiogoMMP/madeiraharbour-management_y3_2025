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

  // ============================================================
  // 🟢 SWAGGER CONFIGURATION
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

**Authentication**: This API uses cookie-based authentication via the main API.
Users must be authenticated through the main API's Google Sign-In flow.
        `,
      },
      servers: [
        {
          url: `http://localhost:${config.port}${config.api.prefix}`,
        },
      ],
      components: {
        securitySchemes: {
          cookieAuth: {
            type: 'apiKey',
            in: 'cookie',
            name: 'user-id',
            description: 'Cookie-based authentication. Authenticate via the main API first.',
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
      security: [
        { cookieAuth: [] },
      ],
    },

    apis: ['./src/api/**/*.ts', './src/loaders/express.ts'],
  };

  const specs = swaggerJsdoc(options);
  app.use('/docs', swaggerUi.serve, swaggerUi.setup(specs));
  // ============================================================

  // Load API routes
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

  app.use((err: any, req: Request, res: Response, next: NextFunction) => {
    res.status(err.status || 500);
    res.json({
      errors: {
        message: err.message,
      },
    });
  });
};
