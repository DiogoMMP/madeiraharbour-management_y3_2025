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

    // Build list prefix for incident types (used when constructing parent references)
    const incidentTypePrefix = config.idGeneration.incidentType.prefix || 'T-INC';

    // 2. Generate Incident Types
    // We'll build incidentTypes with correct hierarchy levels.
    const incidentTypes: any[] = [];
    const incidentTypeLevels: number[] = []; // parallel array storing each type's own level

    // Seed two base incident types: first is top-level (level 1), second is a child of the first (level 2)
    incidentTypes.push({ name: 'Incident Type 1', description: 'Seeded incident type 1', parentIncidentType: null, severityLevel: 'Minor' });
    incidentTypeLevels.push(1); // level for Incident Type 1

    // Second type will reference the first as its parent (parent level = 1)
    incidentTypes.push({ name: 'Incident Type 2', description: 'Seeded incident type 2', parentIncidentType: { parentIncidentTypeId: `${incidentTypePrefix}001`, level: 1 }, severityLevel: 'Major' });
    incidentTypeLevels.push(2); // second type's own level is parent(1) + 1

    // Add 15 more varied incident types, wiring parents and levels correctly.
    const severities = ['Minor', 'Major', 'Critical'];
    for (let i = 1; i <= 15; i++) {
      const severity = severities[i % severities.length] ?? 'Minor';

      // Decide whether this type should be a child of the previous one (introduce some hierarchy)
      const makeChild = (i % 3 === 0);
      let parentIncidentType = null;
      let currentLevel = 1;

      if (makeChild && incidentTypes.length > 0) {
        const parentIndex = incidentTypes.length - 1; // use the most-recent type as parent
        const parentLevel = incidentTypeLevels[parentIndex] ?? 1;
        // parentIncidentType.level stores the parent's level in the hierarchy
        parentIncidentType = { parentIncidentTypeId: `${incidentTypePrefix}${String(parentIndex + 1).padStart(3, '0')}`, level: parentLevel };
        currentLevel = parentLevel + 1; // this type's own level is parent's level + 1
      }

      incidentTypes.push({
        name: `Auto Incident ${i}`,
        description: `Generated incident type definition ${i}`,
        parentIncidentType,
        severityLevel: severity
      });
      incidentTypeLevels.push(currentLevel);
    }

    // Build list of candidate incidentTypeIds (strings) for randomized assignment when seeding incidents
    const incidentTypeIds: string[] = [];
    const totalIncidentTypes = incidentTypes.length;
    for (let idx = 1; idx <= totalIncidentTypes; idx++) {
      incidentTypeIds.push(`${incidentTypePrefix}${String(idx).padStart(3, '0')}`);
    }

    // 3. Generate Operation Plans (Updated with Real Data from Screenshots)
    // ---------------------------------------------------------------------

    // Real Vessels from your Screenshot
    const realVessels = [
      { imo: '3456781', name: 'Gamma Seeder' },
      { imo: '5679076', name: 'Iota Transporter' },
      { imo: '6789127', name: 'Zeta Explorer' },
      { imo: '5679583', name: 'Mu Cruiser' },
      { imo: '5680099', name: 'Omicron Carrier' },
      { imo: '1234567', name: 'Alpha Seeder' },
      { imo: '2345674', name: 'Beta Seeder' },
      { imo: '4567898', name: 'Delta Seeder' },
      { imo: '5678917', name: 'Epsilon Voyager' },
      { imo: '7891238', name: 'Eta Carrier' },
      { imo: '5678905', name: 'Theta Navigator' },
      { imo: '5679246', name: 'Kappa Merchant' }
    ];

    // Real Docks from your Screenshot
    const realDocks = ['D00001', 'D00002', 'D00003', 'D00004', 'D00005', 'D00006'];

    // Matched pairs of Resources and Staff based on the provided tables
    const resourceStaffPairs = [
      { resourceId: 'CR-001', staffId: '100000002', resDesc: 'Ship-to-shore crane' }, // John Smith
      { resourceId: 'CR-001', staffId: '500000000', resDesc: 'Ship-to-shore crane' }, // CraneOperator A
      { resourceId: 'CR-001', staffId: '600000001', resDesc: 'Ship-to-shore crane' }, // CraneOperator B
      { resourceId: 'CR-001', staffId: '800000005', resDesc: 'Ship-to-shore crane' }, // CraneOperator C
      { resourceId: 'CR-002', staffId: '900000007', resDesc: 'Ship-to-shore crane 2' }, // CraneOperator D
      { resourceId: 'CR-002', staffId: '100000010', resDesc: 'Ship-to-shore crane 2' }, // CraneOperator E
      { resourceId: 'TR-001', staffId: '200000012', resDesc: 'Yard truck' },            // CraneOperator F
      { resourceId: 'CR-003', staffId: '300000014', resDesc: 'Ship-to-shore crane 3' }, // CraneOperator G
      { resourceId: 'CR-004', staffId: '800000013', resDesc: 'Additional ship-to-shore crane' }, // CraneOperator J
      { resourceId: 'CR-005', staffId: '200000020', resDesc: 'Additional ship-to-shore crane' }  // CraneOperator M
    ];

    const operationPlans: any[] = [];

    // Generate Operation Plans (Limit to 12 distinct plans based on vessel count)
    for (let i = 0; i < realVessels.length; i++) {
      const selectedVessel = realVessels[i];
      const selectedDock = realDocks[i % realDocks.length];
      const pair = resourceStaffPairs[i % resourceStaffPairs.length];

      // Runtime guards to satisfy TypeScript strict checks and prevent runtime exceptions
      if (!selectedVessel) {
        Logger.warn('seed: selectedVessel undefined for index %d - skipping operation plan', i);
        continue;
      }
      if (!pair) {
        Logger.warn('seed: resource/staff pair undefined for index %d - skipping operation plan', i);
        continue;
      }

      operationPlans.push({
        imo: selectedVessel.imo,
        day: today,
        author: `auto-seed-${i + 1}`,
        algorithm: i % 2 === 0 ? 'Heuristic' : 'Genetic',
        docks: [{ dockId: selectedDock }],
        resources: [{
          resourceId: pair.resourceId,
          dockId: selectedDock,
          assignedStaffId: pair.staffId
        }],
        staff: [{
          staffId: pair.staffId,
          dockId: selectedDock,
          assignedResourceId: pair.resourceId
        }],
        operations: [
          {
            imo: selectedVessel.imo,
            operationType: i % 2 === 0 ? 'Loading' : 'Unloading',
            dockId: selectedDock,
            timeWindow: { startHour: 8 + (i % 5), endHour: 10 + (i % 5) },
            assignedResourceId: pair.resourceId,
            assignedStaffId: pair.staffId
          }
        ],
        createdAt: today,
        changeLogs: [],
        groupId: `GP-${i + 1}`
      });
    }

    // 4. Generate Vessel Visit Executions (Updated with CSV Data)
    // -----------------------------------------------------------------------------

    // Data extracted from VesselVisitNotification.csv
    const csvData = [
      { vvn: '2025-APRAM-000001', status: 'InProgress', vesselIdx: 0, year: 2025, month: 12, day: 30 },
      { vvn: '2025-APRAM-000002', status: 'Submitted', vesselIdx: 1, year: 2026, month: 1, day: 4 },
      { vvn: '2025-APRAM-000003', status: 'Approved', vesselIdx: 1, year: 2025, month: 12, day: 25 },
      { vvn: '2025-APRAM-000004', status: 'Rejected', vesselIdx: 0, year: 2025, month: 12, day: 26 },
      { vvn: '2025-APRAM-000005', status: 'Approved', vesselIdx: 1, year: 2025, month: 12, day: 31 },
      { vvn: '2025-APRAM-000007', status: 'Approved', vesselIdx: 0, year: 2026, month: 1, day: 14 },
      { vvn: '2025-APRAM-000008', status: 'Approved', vesselIdx: 1, year: 2026, month: 1, day: 14 },
      { vvn: '2025-APRAM-000009', status: 'Approved', vesselIdx: 2, year: 2026, month: 1, day: 14 },
      { vvn: '2025-APRAM-000010', status: 'Approved', vesselIdx: 3, year: 2026, month: 1, day: 14 },
      { vvn: '2025-APRAM-000011', status: 'Approved', vesselIdx: 4, year: 2026, month: 1, day: 14 },
      { vvn: '2025-APRAM-000012', status: 'Approved', vesselIdx: 5, year: 2026, month: 1, day: 15 },
      { vvn: '2025-APRAM-000013', status: 'Approved', vesselIdx: 6, year: 2026, month: 1, day: 15 },
      { vvn: '2025-APRAM-000014', status: 'Approved', vesselIdx: 7, year: 2026, month: 1, day: 15 },
      { vvn: '2025-APRAM-000015', status: 'Approved', vesselIdx: 8, year: 2026, month: 1, day: 15 },
      { vvn: '2025-APRAM-000016', status: 'Approved', vesselIdx: 9, year: 2026, month: 1, day: 15 },
      { vvn: '2025-APRAM-000032', status: 'Approved', vesselIdx: 0, year: 2026, month: 1, day: 19 },
      { vvn: '2025-APRAM-000033', status: 'Approved', vesselIdx: 1, year: 2026, month: 1, day: 19 },
      { vvn: '2025-APRAM-000034', status: 'Approved', vesselIdx: 2, year: 2026, month: 1, day: 19 },
      { vvn: '2025-APRAM-000035', status: 'Approved', vesselIdx: 3, year: 2026, month: 1, day: 19 },
      { vvn: '2025-APRAM-000036', status: 'Approved', vesselIdx: 4, year: 2026, month: 1, day: 19 },
      { vvn: '2025-APRAM-000037', status: 'Approved', vesselIdx: 5, year: 2026, month: 1, day: 19 },
      { vvn: '2025-APRAM-000038', status: 'Approved', vesselIdx: 6, year: 2026, month: 1, day: 19 },
      { vvn: '2025-APRAM-000039', status: 'Approved', vesselIdx: 7, year: 2026, month: 1, day: 19 },
      { vvn: '2025-APRAM-000040', status: 'Approved', vesselIdx: 8, year: 2026, month: 1, day: 19 },
      { vvn: '2025-APRAM-000041', status: 'Approved', vesselIdx: 9, year: 2026, month: 1, day: 19 },
      { vvn: '2025-APRAM-000052', status: 'Approved', vesselIdx: 0, year: 2026, month: 1, day: 24 },
      { vvn: '2025-APRAM-000053', status: 'Approved', vesselIdx: 1, year: 2026, month: 1, day: 24 },
      { vvn: '2025-APRAM-000054', status: 'Approved', vesselIdx: 2, year: 2026, month: 1, day: 24 },
      { vvn: '2025-APRAM-000055', status: 'Approved', vesselIdx: 3, year: 2026, month: 1, day: 24 },
      { vvn: '2025-APRAM-000056', status: 'Approved', vesselIdx: 4, year: 2026, month: 1, day: 24 },
      { vvn: '2025-APRAM-000057', status: 'Approved', vesselIdx: 5, year: 2026, month: 1, day: 24 },
      { vvn: '2025-APRAM-000058', status: 'Approved', vesselIdx: 6, year: 2026, month: 1, day: 24 },
      { vvn: '2025-APRAM-000059', status: 'Approved', vesselIdx: 7, year: 2026, month: 1, day: 24 },
      { vvn: '2025-APRAM-000060', status: 'Approved', vesselIdx: 8, year: 2026, month: 1, day: 24 },
      { vvn: '2025-APRAM-000061', status: 'Approved', vesselIdx: 9, year: 2026, month: 1, day: 24 },
      { vvn: '2025-APRAM-000062', status: 'Approved', vesselIdx: 10, year: 2026, month: 1, day: 24 },
      { vvn: '2025-APRAM-000063', status: 'Approved', vesselIdx: 11, year: 2026, month: 1, day: 24 },
      { vvn: '2025-APRAM-000064', status: 'Approved', vesselIdx: 0, year: 2026, month: 1, day: 24 },
      { vvn: '2025-APRAM-000065', status: 'Approved', vesselIdx: 1, year: 2026, month: 1, day: 24 },
      { vvn: '2025-APRAM-000066', status: 'Approved', vesselIdx: 2, year: 2026, month: 1, day: 24 },
      { vvn: '2025-APRAM-000082', status: 'Approved', vesselIdx: 0, year: 2026, month: 1, day: 29 },
      { vvn: '2025-APRAM-000083', status: 'Approved', vesselIdx: 1, year: 2026, month: 1, day: 29 },
      { vvn: '2025-APRAM-000084', status: 'Approved', vesselIdx: 2, year: 2026, month: 1, day: 29 },
      { vvn: '2025-APRAM-000085', status: 'Approved', vesselIdx: 3, year: 2026, month: 1, day: 29 },
      { vvn: '2025-APRAM-000086', status: 'Approved', vesselIdx: 4, year: 2026, month: 1, day: 29 },
      { vvn: '2025-APRAM-000087', status: 'Approved', vesselIdx: 5, year: 2026, month: 1, day: 29 },
      { vvn: '2025-APRAM-000088', status: 'Approved', vesselIdx: 6, year: 2026, month: 1, day: 29 },
      { vvn: '2025-APRAM-000089', status: 'Approved', vesselIdx: 7, year: 2026, month: 1, day: 29 },
      { vvn: '2025-APRAM-000090', status: 'Approved', vesselIdx: 8, year: 2026, month: 1, day: 29 },
      { vvn: '2025-APRAM-000091', status: 'Approved', vesselIdx: 9, year: 2026, month: 1, day: 29 },
      { vvn: '2025-APRAM-000092', status: 'Approved', vesselIdx: 10, year: 2026, month: 1, day: 29 },
      { vvn: '2025-APRAM-000093', status: 'Approved', vesselIdx: 11, year: 2026, month: 1, day: 29 },
      { vvn: '2025-APRAM-000094', status: 'Approved', vesselIdx: 0, year: 2026, month: 1, day: 29 },
      { vvn: '2025-APRAM-000095', status: 'Approved', vesselIdx: 1, year: 2026, month: 1, day: 29 },
      { vvn: '2025-APRAM-000096', status: 'Approved', vesselIdx: 2, year: 2026, month: 1, day: 29 },
      { vvn: '2025-APRAM-000097', status: 'Approved', vesselIdx: 3, year: 2026, month: 1, day: 29 },
      { vvn: '2025-APRAM-000098', status: 'Approved', vesselIdx: 4, year: 2026, month: 1, day: 29 },
      { vvn: '2025-APRAM-000099', status: 'Approved', vesselIdx: 5, year: 2026, month: 1, day: 29 },
      { vvn: '2025-APRAM-000100', status: 'Approved', vesselIdx: 6, year: 2026, month: 1, day: 29 },
      { vvn: '2025-APRAM-000101', status: 'Approved', vesselIdx: 7, year: 2026, month: 1, day: 29 },
      { vvn: '2025-APRAM-000102', status: 'Approved', vesselIdx: 8, year: 2026, month: 1, day: 29 },
      { vvn: '2025-APRAM-000103', status: 'Approved', vesselIdx: 9, year: 2026, month: 1, day: 29 },
      { vvn: '2025-APRAM-000104', status: 'Approved', vesselIdx: 10, year: 2026, month: 1, day: 29 },
      { vvn: '2025-APRAM-000105', status: 'Approved', vesselIdx: 11, year: 2026, month: 1, day: 29 },
      { vvn: '2025-APRAM-000106', status: 'Approved', vesselIdx: 0, year: 2026, month: 1, day: 29 },
      { vvn: '2025-APRAM-000107', status: 'Approved', vesselIdx: 1, year: 2026, month: 1, day: 29 },
      { vvn: '2025-APRAM-000108', status: 'Approved', vesselIdx: 2, year: 2026, month: 1, day: 29 },
      { vvn: '2025-APRAM-000109', status: 'Approved', vesselIdx: 3, year: 2026, month: 1, day: 29 },
      { vvn: '2025-APRAM-000110', status: 'Approved', vesselIdx: 4, year: 2026, month: 1, day: 29 },
      { vvn: '2025-APRAM-000111', status: 'Approved', vesselIdx: 5, year: 2026, month: 1, day: 29 }
    ];

    const vesselVisitExecutions: any[] = [];

    // Prepare a small pool of creators
    const creators: string[] = [];
    for (let c = 0; c < 10; c++) creators.push(`U-${1001 + c}`);

    // Loop through CSV data and create seed objects
    const mapCsvStatusToVveStatus = (s: any) => {
      if (!s || typeof s !== 'string') return 'InProgress';
      const norm = s.trim().toLowerCase();
      // Accepted internal statuses: InProgress, Completed, Cancelled
      if (norm === 'inprogress' || norm === 'in-progress' || norm === 'in progress') return 'InProgress';
      if (norm === 'completed' || norm === 'complete' || norm === 'approved') return 'Completed';
      if (norm === 'cancelled' || norm === 'canceled' || norm === 'rejected') return 'Cancelled';
      // fallback: treat submissions and other transient states as InProgress
      return 'InProgress';
    };

    // Make status assignment more random during seeding.
    // Keep the mapped status most of the time, but with a configurable probability pick a random allowed status.
    const allowedStatuses = ['InProgress', 'Completed', 'Cancelled'];
    const STATUS_RANDOMIZE_PROBABILITY = 0.35; // 35% of entries will get a randomized status

    const chooseRandomStatus = (originalStatus: any) => {
      const mapped = mapCsvStatusToVveStatus(originalStatus);
      if (Math.random() < STATUS_RANDOMIZE_PROBABILITY) {
        // pick a different status than mapped if possible
        const options = allowedStatuses.filter(s => s !== mapped);
        if (options.length === 0) return mapped;
        return options[Math.floor(Math.random() * options.length)];
      }
      return mapped;
    };

    for (let i = 0; i < csvData.length; i++) {
      const row = csvData[i];
      if (!row) {
        Logger.warn('seed: csvData row undefined for index %d - skipping', i);
        continue;
      }
      // Map vesselIdx to realVessels array
      const selectedVessel = realVessels[row.vesselIdx];
      if (!selectedVessel) {
        Logger.warn('seed: selectedVessel undefined for csv row index %d (vesselIdx=%s) - skipping', i, String(row.vesselIdx));
        continue;
      }

      // Construct Arrival Date (Months are 0-indexed in JS Date)
      const arrivalDate = new Date(row.year, row.month - 1, row.day);

      vesselVisitExecutions.push({
        vvnId: row.vvn,
        vesselIMO: selectedVessel.imo,
        arrivalTime: arrivalDate,
        userId: creators[i % creators.length],
        // Use randomized status to introduce variety in the bootstrap dataset
        status: chooseRandomStatus(row.status)
      });
    }

    // Persist VVEs and collect their generated domainIds (VVE domain ids)
    const vveDomainIds: string[] = [];
    for (const vveRaw of vesselVisitExecutions) {
      try {
        const vveDomain = (VveMap as any).toDomainFromDTO ? (VveMap as any).toDomainFromDTO(vveRaw) : VveMap.toDomain(vveRaw);
        if (!vveDomain) {
          Logger.error('VVE mapping returned falsy value for raw VVE: %o', vveRaw);
          continue; // skip this item but continue seeding others
        }
        const savedVve = await vveRepo.save(vveDomain);
        // Informational log for seeded VVE: vvn, chosen status, and generated domain id
        try {
          Logger.info('Seed: created VVE vvn=%s status=%s domainId=%s', vveRaw.vvnId, vveRaw.status, savedVve.id.toString());
        } catch (logErr) {
          // Logging should never break seeding; swallow but record debug
          Logger.debug('Seed: VVE created but failed to log info: %o', logErr);
        }
        vveDomainIds.push(savedVve.id.toString());
      } catch (e) {
        Logger.error('Error saving VVE during seed: %o', e);
        // Continue seeding others even if one fails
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

    // Create incidents for a subset of the new VVEs
    for (const vveId of vveDomainIds) {
      // 50% chance to have an incident for a visit
      if (Math.random() > 0.5) continue;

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
