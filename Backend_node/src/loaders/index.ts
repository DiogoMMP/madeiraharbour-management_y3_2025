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
    }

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
    }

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

    await dependencyInjectorLoader({
        mongoConnection,
        schemas: [
            operationPlanSchema,
            incidentTypeSchema,
            complementaryTaskCategorySchema
        ],
        controllers: [
            operationPlanController,
            incidentTypeController,
            complementaryTaskController,
            vvnController
        ],
        repos: [
            operationPlanRepo,
            incidentTypeRepo,
            complementaryTaskCategoryRepo
        ],
        services: [
            operationPlanService,
            incidentTypeService,
            complementaryTaskCategoryService,
            vvnService
        ]
    });
    Logger.info('✌️ Schemas, Controllers, Repositories, Services, etc. loaded');

    await expressLoader({app: expressApp});
    Logger.info('✌️ Express loaded');
};
