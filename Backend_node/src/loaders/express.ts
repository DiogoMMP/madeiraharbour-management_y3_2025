import express, { type Request, type Response, type NextFunction } from 'express';
import cors from 'cors';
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
  app.use(cors());
  app.use(express.json());

  // ============================================================
  // 🟢 SWAGGER CONFIGURATION
  // ============================================================
  const options = {
    definition: {
      openapi: '3.0.0',
      info: {
        title: 'Bulletproof Node API',
        version: '1.0.0',
        description: 'API Documentation for the Bulletproof Node.js Boilerplate',
      },
      servers: [
        {
          url: `http://localhost:${config.port}${config.api.prefix}`,
        },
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
