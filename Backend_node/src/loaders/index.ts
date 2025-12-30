import expressLoader from './express.js';
import dependencyInjectorLoader from './dependencyInjector.js';
import mongooseLoader from './mongoose.js';
import Logger from './logger.js';
import type {Application} from 'express';

import config from '../config/index.js';

export default async ({expressApp}: { expressApp: Application }) => {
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

  const vesselVisitExecutionSchema = {
    name: 'vesselVisitExecutionSchema',
    schema: '../persistence/schemas/vesselVisitExecutionSchema.js',
  };

    const complementaryTaskCategorySchema = {
        name: 'complementaryTaskCategorySchema',
        schema: '../persistence/schemas/complementaryTaskCategorySchema.js',
    };

    const operationPlanController = {
        name: config.controllers.operationPlan.name,
        path: config.controllers.operationPlan.path
    };

    const incidentTypeController = {
        name: config.controllers.incidentType.name,
        path: config.controllers.incidentType.path
    };

    const complementaryTaskController = {
        name: config.controllers.complementaryTaskCategory.name,
        path: config.controllers.complementaryTaskCategory.path
    };

  const vveController = {
    name: config.controllers.vve.name,
    path: config.controllers.vve.path
  };

  const operationPlanRepo = {
    name: config.repos.operationPlan.name,
    path: config.repos.operationPlan.path
  };

    const incidentTypeRepo = {
        name: config.repos.incidentType.name,
        path: config.repos.incidentType.path
    };

    const complementaryTaskCategoryRepo = {
        name: config.repos.complementaryTaskCategory.name,
        path: config.repos.complementaryTaskCategory.path
    };

    const complementaryTaskRecordSchema = {
        name: 'complementaryTaskRecordSchema',
        schema: '../persistence/schemas/complementaryTaskRecordSchema.js'
    };

    const complementaryTaskRecordController = {
        name: config.controllers.complementaryTaskRecord.name,
        path: config.controllers.complementaryTaskRecord.path
    };

    const complementaryTaskRecordRepo = {
        name: config.repos.complementaryTaskRecord.name,
        path: config.repos.complementaryTaskRecord.path
    };

    const complementaryTaskRecordService = {
        name: config.services.complementaryTaskRecord.name,
        path: config.services.complementaryTaskRecord.path
    };

    const vveRepo = {
        name: config.repos.vve.name,
        path: config.repos.vve.path
    };

    const operationPlanService = {
        name: config.services.operationPlan.name,
        path: config.services.operationPlan.path
    };

    const incidentTypeService = {
        name: config.services.incidentType.name,
        path: config.services.incidentType.path
    };

    const complementaryTaskCategoryService = {
        name: config.services.complementaryTaskCategory.name,
        path: config.services.complementaryTaskCategory.path
    };

    const vvnController = {
        name: config.controllers.vvn.name,
        path: config.controllers.vvn.path
    };

    const vvnService = {
        name: config.services.vvnService.name,
        path: config.services.vvnService.path
    };

    const vveService = {
        name: config.services.vve.name,
        path: config.services.vve.path
    };

    // VVE Metrics Service for calculating performance metrics
    const vveMetricsService = {
        name: 'VVEMetricsService',
        path: '../services/VVEMetricsService.js'
    };

    const incidentSchema = {
        name: 'incidentSchema',
        schema: '../persistence/schemas/incidentSchema.js'
    };

    const incidentController = {
        name: config.controllers.incident.name,
        path: config.controllers.incident.path
    };

    const incidentRepo = {
        name: config.repos.incident.name,
        path: config.repos.incident.path
    };

    const incidentService = {
        name: config.services.incident.name,
        path: config.services.incident.path
    };

    await dependencyInjectorLoader({
        mongoConnection,
        schemas: [
            operationPlanSchema,
            incidentTypeSchema,
            complementaryTaskCategorySchema,
            complementaryTaskRecordSchema,
            vesselVisitExecutionSchema,
            incidentSchema
        ],
        controllers: [
            operationPlanController,
            incidentTypeController,
            complementaryTaskController,
            complementaryTaskRecordController,
            vvnController,
            vveController,
            incidentController
        ],
        repos: [
            operationPlanRepo,
            incidentTypeRepo,
            complementaryTaskCategoryRepo,
            complementaryTaskRecordRepo,
            vveRepo,
            incidentRepo
        ],
        services: [
            operationPlanService,
            incidentTypeService,
            complementaryTaskCategoryService,
            complementaryTaskRecordService,
            vvnService,
            vveService,
            incidentService,
            vveMetricsService
        ]
    });
    Logger.info('✌️ Schemas, Controllers, Repositories, Services, etc. loaded');

    await expressLoader({app: expressApp});
    Logger.info('✌️ Express loaded');
};
