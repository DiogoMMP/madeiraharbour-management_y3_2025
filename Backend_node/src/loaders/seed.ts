import 'reflect-metadata';
import { Container } from 'typedi';
import mongoose from 'mongoose';
import mongooseLoader from './mongoose.js';
import dependencyInjectorLoader from './dependencyInjector.js';
import Logger from './logger.js';
import config from '../config/index.js';

// Mappers for domain conversions
import { OperationPlanMap } from '../mappers/OperationPlanMap.js';
import { IncidentTypeMap } from '../mappers/IncidentTypeMap.js';
import { ComplementaryTaskCategoryMap } from '../mappers/ComplementaryTaskCategoryMap.js';

async function run() {
  try {
    // Connect to MongoDB using the project's loader
    const mongoConnection = await mongooseLoader();
    Logger.info('Connected to Mongo for seeding');

    // Always drop the entire database to fully reset state
    Logger.warn('Dropping entire MongoDB database as part of seed (to fully reset state)');
    try {
      // mongoConnection returned by mongooseLoader is the native Db instance
      await (mongoConnection as any).dropDatabase();
      Logger.info('Database dropped successfully.');
    } catch (dropErr) {
      Logger.error('Error dropping database: %o', dropErr);
      return process.exit(1);
    }

    // Prepare the same schema/repo/service lists used by the app loader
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

    const operationPlanRepoConf = {
      name: config.repos.operationPlan.name,
      path: config.repos.operationPlan.path,
    };

    const incidentTypeRepoConf = {
      name: config.repos.incidentType.name,
      path: config.repos.incidentType.path,
    };

    const complementaryTaskCategoryRepoConf = {
      name: config.repos.complementaryTaskCategory.name,
      path: config.repos.complementaryTaskCategory.path,
    };

    // We don't need controllers/services for seeding; pass minimal arrays
    await dependencyInjectorLoader({
      mongoConnection,
      schemas: [operationPlanSchema, incidentTypeSchema, complementaryTaskCategorySchema],
      controllers: [],
      repos: [operationPlanRepoConf, incidentTypeRepoConf, complementaryTaskCategoryRepoConf],
      services: []
    });

    // Retrieve Mongoose models from DI container
    const ComplementaryTaskCategoryModel: any = Container.get('complementaryTaskCategorySchema');
    const IncidentTypeModel: any = Container.get('incidentTypeSchema');
    const OperationPlanModel: any = Container.get('operationPlanSchema');

    // Instantiate repo classes manually using the Mongoose models and logger
    const { default: ComplementaryTaskCategoryRepoClass } = await import('../repos/ComplementaryTaskCategoryRepo.js');
    const { default: IncidentTypeRepoClass } = await import('../repos/IncidentTypeRepo.js');
    const { default: OperationPlanRepoClass } = await import('../repos/OperationPlanRepo.js');
    const logger = Container.get('logger');

    const complementaryTaskCategoryRepo: any = new ComplementaryTaskCategoryRepoClass(ComplementaryTaskCategoryModel, logger);
    const incidentTypeRepo: any = new IncidentTypeRepoClass(IncidentTypeModel, logger);
    const operationPlanRepo: any = new OperationPlanRepoClass(OperationPlanModel, logger);

    // Seed data definitions (DTO-like shapes)
    const now = new Date();
    const today = { day: now.getDate(), month: now.getMonth() + 1, year: now.getFullYear() };

    const complementaryTaskCategories = [
      { name: 'Categoria A', description: 'Seeded category A', duration: { duration: 30, unit: 'minutes' } },
      { name: 'Categoria B', description: 'Seeded category B', duration: { duration: 45, unit: 'minutes' } }
    ];

    const incidentTypes = [
      { name: 'Incident Type 1', description: 'Seeded incident type 1', parentIncidentType: null, severityLevel: 'Minor' },
      { name: 'Incident Type 2', description: 'Seeded incident type 2', parentIncidentType: { parentIncidentTypeId: 'T-INC001', level: 2 }, severityLevel: 'Major' }
    ];

    const operationPlans = [
      {
        imo: '1234567',
        day: today,
        author: 'seed',
        algorithm: 'Heuristic',
        docks: [{ dockId: 'D1' }],
        resources: [{ resourceId: 'R1', dockId: 'D1', assignedStaffId: 'S1' }],
        staff: [{ staffId: 'S1', dockId: 'D1', assignedResourceId: 'R1' }],
        operations: [
          { imo: '1234567', operationType: 'Preparing', dockId: 'D1', timeWindow: { startHour: 1, endHour: 3 }, assignedResourceId: 'R1', assignedStaffId: 'S1' }
        ],
        createdAt: today,
        changeLogs: [],
        groupId: 'GP-1'
      }
    ];

    // Generic helper to seed via repo using mapper -> domain -> repo.save
    async function seedViaRepo(repo: any, mapper: any, items: any[], name: string) {
      Logger.info(`${name}: seeding ${items.length} items via repo...`);
      for (const it of items) {
        let domainObj: any = null;
        try {
          // Use mapper's toDomainFromDTO when available
          if (mapper && typeof mapper.toDomainFromDTO === 'function') {
            domainObj = mapper.toDomainFromDTO(it);
          } else {
            domainObj = it;
          }
        } catch (mErr) {
          Logger.error(`${name}: mapper error for item %o: %o`, it, mErr);
          throw mErr;
        }

        if (!domainObj) {
          Logger.error(`${name}: failed to map item to domain: %o`, it);
          throw new Error(`${name}: mapping failed`);
        }

        try {
          const saved = await repo.save(domainObj);
          Logger.info(`${name}: saved via repo with id %s`, saved.id.toString());
        } catch (saveErr) {
          Logger.error(`${name}: repo.save error for %o: %o`, it, saveErr);
          throw saveErr;
        }
      }
    }

    // Run seeds through repos for all entities
    try {
      await seedViaRepo(complementaryTaskCategoryRepo, ComplementaryTaskCategoryMap, complementaryTaskCategories, 'ComplementaryTaskCategory');
      await seedViaRepo(incidentTypeRepo, IncidentTypeMap, incidentTypes, 'IncidentType');
      await seedViaRepo(operationPlanRepo, OperationPlanMap, operationPlans, 'OperationPlan');
    } catch (err) {
      Logger.error('Seeding failed: %o', err);
      await mongoose.disconnect();
      return process.exit(1);
    }

    // Disconnect
    await mongoose.disconnect();
    Logger.info('Mongo disconnected. Seed finished.');
    process.exit(0);
  } catch (err) {
    Logger.error('Seed failed: %o', err);
    try { await mongoose.disconnect(); } catch (e) {}
    process.exit(1);
  }
}

run();
