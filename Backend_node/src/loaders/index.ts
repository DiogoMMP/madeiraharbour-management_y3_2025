import expressLoader from './express.js';
import dependencyInjectorLoader from './dependencyInjector.js';
import mongooseLoader from './mongoose.js';
import Logger from './logger.js';
import type { Application } from 'express';

import config from '../config/index.js';

export default async ({ expressApp }: { expressApp: Application }) => {
  const mongoConnection = await mongooseLoader();
  Logger.info('✌️ DB loaded and connected!');

  const operationPlanSchema = {
    name: 'operationPlanSchema',
    schema: '../persistence/schemas/operationPlanSchema.js',
  };

  const operationPlanController = {
    name: config.controllers.operationPlan.name,
    path: config.controllers.operationPlan.path
  };

  const operationPlanRepo = {
    name: config.repos.operationPlan.name,
    path: config.repos.operationPlan.path
  };

  const operationPlanService = {
    name: config.services.operationPlan.name,
    path: config.services.operationPlan.path
  };

  const vvnController = {
    name: config.controllers.vvn.name,
    path: config.controllers.vvn.path
  };

  const vvnService = {
    name: config.services.vvnService.name,
    path: config.services.vvnService.path
  };

  await dependencyInjectorLoader({
    mongoConnection,
    schemas: [
      operationPlanSchema
    ],
    controllers: [
      operationPlanController,
      vvnController
    ], 
    repos: [
      operationPlanRepo
    ],
    services: [
      operationPlanService,
      vvnService
    ]
  });
  Logger.info('✌️ Schemas, Controllers, Repositories, Services, etc. loaded');

  await expressLoader({ app: expressApp });
  Logger.info('✌️ Express loaded');
};
