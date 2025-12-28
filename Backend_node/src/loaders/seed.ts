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
import { VveMap } from '../mappers/VveMap.js';
import { IncidentMap } from '../mappers/IncidentMap.js';
import { generateNextId as genNextId } from '../utils/IDGenerator_3Digits.js';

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

    const vesselVisitExecutionSchema = {
      name: 'vesselVisitExecutionSchema',
      schema: '../persistence/schemas/vesselVisitExecutionSchema.js',
    };

    const incidentSchema = {
      name: 'incidentSchema',
      schema: '../persistence/schemas/IncidentSchema.js'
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

    const vveRepoConf = {
      name: config.repos.vve.name,
      path: config.repos.vve.path,
    };

    const incidentRepoConf = {
      name: 'IncidentRepo',
      path: '../repos/IncidentRepo.js'
    };

    // We don't need controllers/services for seeding; pass minimal arrays
    await dependencyInjectorLoader({
      mongoConnection,
      schemas: [
          operationPlanSchema,
          incidentTypeSchema,
          complementaryTaskCategorySchema,
          vesselVisitExecutionSchema,
          incidentSchema
      ],
      controllers: [],
      repos: [
        operationPlanRepoConf,
        incidentTypeRepoConf,
        complementaryTaskCategoryRepoConf,
        vveRepoConf,
        incidentRepoConf
      ],
      services: []
    });

    // Retrieve Mongoose models from DI container
    const ComplementaryTaskCategoryModel: any = Container.get('complementaryTaskCategorySchema');
    const IncidentTypeModel: any = Container.get('incidentTypeSchema');
    const OperationPlanModel: any = Container.get('operationPlanSchema');
    const VesselVisitExecutionModel: any = Container.get('vesselVisitExecutionSchema');

    // Instantiate repo classes manually using the Mongoose models and logger
    const { default: ComplementaryTaskCategoryRepoClass } = await import('../repos/ComplementaryTaskCategoryRepo.js');
    const { default: IncidentTypeRepoClass } = await import('../repos/IncidentTypeRepo.js');
    const { default: OperationPlanRepoClass } = await import('../repos/OperationPlanRepo.js');
    const { default: VveRepoClass } = await import('../repos/VveRepo.js');
    const { default: IncidentRepoClass } = await import('../repos/IncidentRepo.js');

    const logger = Container.get('logger');

    const complementaryTaskCategoryRepo: any = new ComplementaryTaskCategoryRepoClass(ComplementaryTaskCategoryModel, logger);
    const incidentTypeRepo: any = new IncidentTypeRepoClass(IncidentTypeModel, logger);
    const operationPlanRepo: any = new OperationPlanRepoClass(OperationPlanModel, logger);
    const vveRepo: any = new VveRepoClass(VesselVisitExecutionModel, logger);
    const IncidentModel: any = Container.get('incidentSchema');
    const incidentRepo: any = new IncidentRepoClass(IncidentModel, logger);

    // --- Data Generation Helpers ---
    const now = new Date();
    const today = { day: now.getDate(), month: now.getMonth() + 1, year: now.getFullYear() };

    // 1. Generate Complementary Task Categories
    const complementaryTaskCategories = [
      { name: 'Categoria A', description: 'Seeded category A', duration: { duration: 30, unit: 'minutes' } },
      { name: 'Categoria B', description: 'Seeded category B', duration: { duration: 45, unit: 'minutes' } }
    ];
    // Add 10 more varied categories
    for (let i = 1; i <= 10; i++) {
      complementaryTaskCategories.push({
        name: `Generated Category ${i}`,
        description: `Automatically generated category description ${i}`,
        duration: { duration: 15 * i, unit: 'minutes' }
      });
    }

    // 2. Generate Incident Types
    const incidentTypes = [
      { name: 'Incident Type 1', description: 'Seeded incident type 1', parentIncidentType: null, severityLevel: 'Minor' },
      { name: 'Incident Type 2', description: 'Seeded incident type 2', parentIncidentType: { parentIncidentTypeId: 'T-INC001', level: 2 }, severityLevel: 'Major' }
    ];
    // Add 15 more varied incident types
    const severities = ['Minor', 'Major', 'Critical'];
    for (let i = 1; i <= 15; i++) {
      // Ensure we always have a defined string (TS array index may return undefined)
      const severity = severities[i % severities.length] ?? 'Minor';
      incidentTypes.push({
        name: `Auto Incident ${i}`,
        description: `Generated incident type definition ${i}`,
        // parentIncidentTypeId must follow pattern T-INC###; pad numeric part to 3 digits
        parentIncidentType: i % 3 === 0 ? { parentIncidentTypeId: `T-INC${String(i - 1).padStart(3, '0')}`, level: 1 } : null,
        severityLevel: severity
      });
    }

    // Build list of candidate incidentTypeIds (strings) for randomized assignment when seeding incidents
    const incidentTypePrefix = config.idGeneration.incidentType.prefix || 'T-INC';
    const incidentTypeIds: string[] = [];
    const totalIncidentTypes = incidentTypes.length;
    for (let idx = 1; idx <= totalIncidentTypes; idx++) {
      incidentTypeIds.push(`${incidentTypePrefix}${String(idx).padStart(3, '0')}`);
    }

    // 3. Generate Operation Plans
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
    // Add 10 more varied operation plans
    for (let i = 1; i <= 10; i++) {
      operationPlans.push({
        imo: `${1000000 + i}`,
        day: today,
        author: `auto-seed-${i}`,
        algorithm: i % 2 === 0 ? 'Heuristic' : 'Genetic',
        docks: [{ dockId: `D${(i % 3) + 1}` }],
        resources: [{ resourceId: `R${i}`, dockId: `D${(i % 3) + 1}`, assignedStaffId: `S${i}` }],
        staff: [{ staffId: `S${i}`, dockId: `D${(i % 3) + 1}`, assignedResourceId: `R${i}` }],
        operations: [
          {
            imo: `${1000000 + i}`,
            operationType: i % 2 === 0 ? 'Loading' : 'Unloading',
            dockId: `D${(i % 3) + 1}`,
            timeWindow: { startHour: 8 + (i%5), endHour: 10 + (i%5) },
            assignedResourceId: `R${i}`,
            assignedStaffId: `S${i}`
          }
        ],
        createdAt: today,
        changeLogs: [],
        groupId: `GP-${i + 1}`
      });
    }

    // 4. Generate Vessel Visit Executions (bootstrap)
    const vesselVisitExecutions: any[] = [];
    const statuses = ['InProgress', 'Completed'];

    // Prepare a small pool of creators to use both for VVEs and incidents
    const creators: string[] = [];
    for (let c = 0; c < 10; c++) creators.push(`U-${1001 + c}`);

    // Generate 10 Vessel Visit Executions (lightweight)
    for (let i = 1; i <= 10; i++) {
      const vvnId = `${1000000 + i}`;
      const arrivalDate = new Date();
      arrivalDate.setDate(arrivalDate.getDate() - (Math.floor(Math.random() * 10)));

      vesselVisitExecutions.push({
        vvnId: vvnId,
        vesselIMO: `${1000000 + i}`,
        arrivalTime: arrivalDate,
        userId: creators[(i - 1) % creators.length],
        status: statuses[i % statuses.length]
      });
    }

    // Persist VVEs and collect their generated domainIds (VVE domain ids)
    const vveDomainIds: string[] = [];
    for (const vveRaw of vesselVisitExecutions) {
      try {
        const vveDomain = (VveMap as any).toDomainFromDTO ? (VveMap as any).toDomainFromDTO(vveRaw) : VveMap.toDomain(vveRaw);
        if (!vveDomain) throw new Error('Failed mapping VVE');
        const savedVve = await vveRepo.save(vveDomain);
        vveDomainIds.push(savedVve.id.toString());
      } catch (e) {
        Logger.error('Error saving VVE during seed: %o', e);
        throw e;
      }

    }

    // 5. Generate Incidents referencing persisted VVE domain ids
    const incidents: any[] = [];
    const incidentDescriptions = [
      'Oil leak detected during refueling.',
      'Crane malfunction caused delay.',
      'Personnel injury on dock 3.',
      'Container damaged during offloading.',
      'Unexpected power outage in sector B.',
      'Communication failure with vessel.'
    ];

    for (const vveId of vveDomainIds) {
      const start = new Date();
      start.setMinutes(start.getMinutes() + Math.floor(Math.random() * 120));

      const incidentTypeId = incidentTypeIds[Math.floor(Math.random() * incidentTypeIds.length)];
      const severity = severities[Math.floor(Math.random() * severities.length)];
      const description = incidentDescriptions[Math.floor(Math.random() * incidentDescriptions.length)];
      const creatorForIncident = creators[Math.floor(Math.random() * creators.length)];
      const isResolved = Math.random() < 0.5;

      const incidentObj: any = {
        incidentTypeId: incidentTypeId,
        startTime: start,
        severity: severity,
        description: description,
        creatorId: creatorForIncident,
        affectedVves: [vveId],
        status: isResolved ? 'Resolved' : 'Active'
      };

      if (isResolved) {
        const end = new Date(start);
        end.setHours(end.getHours() + 2);
        incidentObj.endTime = end;
        incidentObj.duration = 120;
      }

      incidents.push(incidentObj);
    }

    // Generic helper to seed via repo using mapper -> domain -> repo.save
    async function seedViaRepo(repo: any, mapper: any, items: any[], name: string) {
      Logger.info(`${name}: seeding ${items.length} items via repo...`);
      let seedCounter = 0;
      for (const it of items) {
         let domainObj: any = null;
         try {
           // If seeding incidents, make sure start/end times meet domain constraints at mapping time
           if (name === 'Incident') {
             const nowCheck = new Date();
             // Ensure a safety offset (5 minutes) plus seedCounter seconds so items remain in future during long runs
             const baseMs = nowCheck.getTime() + 5 * 60 * 1000 + (seedCounter * 1000);
             if (it.startTime) {
               it.startTime = (it.startTime instanceof Date) ? it.startTime : new Date(it.startTime);
             } else {
               it.startTime = new Date(baseMs);
             }
             // If computed startTime is still before baseMs, set it to baseMs
             if ((it.startTime as Date).getTime() < baseMs) {
               it.startTime = new Date(baseMs);
             }
             if (it.endTime) {
               it.endTime = (it.endTime instanceof Date) ? it.endTime : new Date(it.endTime);
               if ((it.endTime as Date).getTime() <= (it.startTime as Date).getTime()) {
                 it.endTime = new Date((it.startTime as Date).getTime() + 2 * 60 * 60 * 1000); // +2 hours
               }
             }
             if (it.duration !== undefined && it.duration < 0) {
               it.duration = undefined;
             }
             seedCounter++;
           }
         // Prefer mapper.toDomainFromDTO, then mapper.toDomain, otherwise use raw
         if (mapper && typeof mapper.toDomainFromDTO === 'function') {
           domainObj = mapper.toDomainFromDTO(it);
         } else if (mapper && typeof mapper.toDomain === 'function') {
           // toDomain accepts persistence or DTO shapes
           domainObj = mapper.toDomain(it);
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
      // VVEs already created above and their domainIds collected; skip re-seeding them here
      // Seed the generated incidents (use IncidentMap toDomain)
      await seedViaRepo(incidentRepo, IncidentMap, incidents, 'Incident');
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
