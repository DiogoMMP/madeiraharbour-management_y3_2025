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

  const incidentTypeSchema = {
    name: 'incidentTypeSchema',
    schema: '../persistence/schemas/incidentTypeSchema.js',
  };

  const operationPlanController = {
    name: config.controllers.operationPlan.name,
    path: config.controllers.operationPlan.path
  };

  const incidentTypeController = {
    name: config.controllers.incidentType.name,
    path: config.controllers.incidentType.path
  };

  const operationPlanRepo = {
    name: config.repos.operationPlan.name,
    path: config.repos.operationPlan.path
  };

  const incidentTypeRepo = {
    name: config.repos.incidentType.name,
    path: config.repos.incidentType.path
  };

  const operationPlanService = {
    name: config.services.operationPlan.name,
    path: config.services.operationPlan.path
  };

  const incidentTypeService = {
    name: config.services.incidentType.name,
    path: config.services.incidentType.path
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
      operationPlanSchema,
      incidentTypeSchema
    ],
    controllers: [
      operationPlanController,
      incidentTypeController,
      vvnController
    ], 
    repos: [
      operationPlanRepo,
      incidentTypeRepo
    ],
    services: [
      operationPlanService,
      incidentTypeService,
      vvnService
    ]
  });
  Logger.info('✌️ Schemas, Controllers, Repositories, Services, etc. loaded');

  await expressLoader({ app: expressApp });
  Logger.info('✌️ Express loaded');
};
