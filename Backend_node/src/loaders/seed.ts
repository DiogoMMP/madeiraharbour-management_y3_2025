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
import { ComplementaryTaskRecordMap } from '../mappers/ComplementaryTaskRecordMap.js';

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

    const complementaryTaskRecordSchema = {
      name: 'complementaryTaskRecordSchema',
      schema: '../persistence/schemas/complementaryTaskRecordSchema.js'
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

    const complementaryTaskRecordRepoConf = {
      name: 'ComplementaryTaskRecordRepo',
      path: '../repos/ComplementaryTaskRecordRepo.js'
    };

    // We don't need controllers/services for seeding; pass minimal arrays
    await dependencyInjectorLoader({
      mongoConnection,
      schemas: [
        operationPlanSchema,
        incidentTypeSchema,
        complementaryTaskCategorySchema,
        vesselVisitExecutionSchema,
        incidentSchema,
        complementaryTaskRecordSchema
      ],
      controllers: [],
      repos: [
        operationPlanRepoConf,
        incidentTypeRepoConf,
        complementaryTaskCategoryRepoConf,
        vveRepoConf,
        incidentRepoConf,
        complementaryTaskRecordRepoConf
      ],
      services: []
    });

    // Retrieve Mongoose models from DI container
    const ComplementaryTaskCategoryModel: any = Container.get('complementaryTaskCategorySchema');
    const IncidentTypeModel: any = Container.get('incidentTypeSchema');
    const OperationPlanModel: any = Container.get('operationPlanSchema');
    const VesselVisitExecutionModel: any = Container.get('vesselVisitExecutionSchema');
    const ComplementaryTaskRecordModel: any = Container.get('complementaryTaskRecordSchema');

    // Instantiate repo classes manually using the Mongoose models and logger
    const { default: ComplementaryTaskCategoryRepoClass } = await import('../repos/ComplementaryTaskCategoryRepo.js');
    const { default: IncidentTypeRepoClass } = await import('../repos/IncidentTypeRepo.js');
    const { default: OperationPlanRepoClass } = await import('../repos/OperationPlanRepo.js');
    const { default: VveRepoClass } = await import('../repos/VveRepo.js');
    const { default: IncidentRepoClass } = await import('../repos/IncidentRepo.js');
    const { default: ComplementaryTaskRecordRepoClass } = await import('../repos/ComplementaryTaskRecordRepo.js');

    const logger = Container.get('logger');

    const complementaryTaskCategoryRepo: any = new ComplementaryTaskCategoryRepoClass(ComplementaryTaskCategoryModel, logger);
    const incidentTypeRepo: any = new IncidentTypeRepoClass(IncidentTypeModel, logger);
    const operationPlanRepo: any = new OperationPlanRepoClass(OperationPlanModel, logger);
    const vveRepo: any = new VveRepoClass(VesselVisitExecutionModel, logger);
    const IncidentModel: any = Container.get('incidentSchema');
    const incidentRepo: any = new IncidentRepoClass(IncidentModel, logger);
    const complementaryTaskRecordRepo: any = new ComplementaryTaskRecordRepoClass(ComplementaryTaskRecordModel, logger);

    // --- Data Generation Helpers ---
    // note: We intentionally do not create a global `today` object here because generated plans use the VVE arrival day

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

    // 3. Generate Operation Plans (Updated with Real Data from CSVs)
    // ---------------------------------------------------------------------

    // [Source: Dock.csv]
    const csvDocks = [
      { id: 1, dockId: 'D00001', name: 'Dock 00001', location: 'Pier 1' },
      { id: 2, dockId: 'D00002', name: 'Dock 00002', location: 'Pier 2' },
      { id: 3, dockId: 'D00003', name: 'Dock 00003', location: 'Pier 3' },
      { id: 4, dockId: 'D00004', name: 'Dock 00004', location: 'Pier 4' },
      { id: 5, dockId: 'D00005', name: 'Dock 00005', location: 'Pier 5' },
      { id: 6, dockId: 'D00006', name: 'Dock 00006', location: 'Pier 6' },
    ];

    // [Source: physical_resources.csv]
    // Note: assignedDockInternalId maps to the 'id' field in csvDocks
    const csvResources = [
      { resourceId: 'CR-001', desc: 'Ship-to-shore crane', assignedDockInternalId: 1 },
      { resourceId: 'TR-001', desc: 'Yard truck', assignedDockInternalId: 2 },
      { resourceId: 'GEN-001', desc: 'Generic support equipment', assignedDockInternalId: null },
      { resourceId: 'CR-002', desc: 'Ship-to-shore crane 2', assignedDockInternalId: 2 },
      { resourceId: 'CR-003', desc: 'Ship-to-shore crane 3', assignedDockInternalId: 3 },
      { resourceId: 'CR-004', desc: 'Additional ship-to-shore crane', assignedDockInternalId: 2 },
      { resourceId: 'CR-005', desc: 'Additional ship-to-shore crane', assignedDockInternalId: 2 },
    ];

    // [Source: staff.csv]
    // Note: matches staff to a resourceId found in csvResources
    const csvStaff = [
      { staffId: '100000002', name: 'John Smith', resourceId: 'CR-001' },
      { staffId: '200000004', name: 'Maria Garcia', resourceId: null },
      { staffId: '300000006', name: 'Alex Johnson', resourceId: null },
      { staffId: '500000000', name: 'CraneOperator A Alpha', resourceId: 'CR-001' },
      { staffId: '600000001', name: 'CraneOperator B Bravo', resourceId: 'CR-001' },
      { staffId: '800000005', name: 'CraneOperator C Charlie', resourceId: 'CR-001' },
      { staffId: '900000007', name: 'CraneOperator D Alpha', resourceId: 'CR-002' },
      { staffId: '100000010', name: 'CraneOperator E Bravo', resourceId: 'CR-002' },
      { staffId: '200000012', name: 'CraneOperator F Charlie', resourceId: 'CR-002' },
      { staffId: '300000014', name: 'CraneOperator G Alpha', resourceId: 'CR-003' },
      { staffId: '500000018', name: 'CraneOperator H Bravo', resourceId: 'CR-003' },
      { staffId: '600000010', name: 'CraneOperator I Charlie', resourceId: 'CR-003' },
      { staffId: '800000013', name: 'CraneOperator J Alpha', resourceId: 'CR-004' },
      { staffId: '900000015', name: 'CraneOperator K Bravo', resourceId: 'CR-004' },
      { staffId: '100000029', name: 'CraneOperator L Charlie', resourceId: 'CR-004' },
      { staffId: '200000020', name: 'CraneOperator M Alpha', resourceId: 'CR-005' },
      { staffId: '300000022', name: 'CraneOperator N Bravo', resourceId: 'CR-005' },
      { staffId: '500000026', name: 'CraneOperator O Charlie', resourceId: 'CR-005' },
    ];

    // --- Processing Relationships ---

    // 1. Build Map: DockInternalId (1) -> DockId ('D00001')
    const dockIdMap = new Map<number, string>();
    csvDocks.forEach(d => dockIdMap.set(d.id, d.dockId));

    // 2. Map Resources to Docks strictly using the CSV internal IDs
    // allow undefined when a resource has no assigned dock
    const assignedDockByResource: Record<string, string | undefined> = {};
    const physicalResourceDocs: any[] = [];

    csvResources.forEach(r => {
      let assignedDockId = null;
      // If resource has a dock assignment in CSV, resolve it to the string ID
      if (r.assignedDockInternalId !== null && dockIdMap.has(r.assignedDockInternalId)) {
        assignedDockId = dockIdMap.get(r.assignedDockInternalId);
        assignedDockByResource[r.resourceId] = assignedDockId!;
      }

      physicalResourceDocs.push({
        resourceId: r.resourceId,
        description: r.desc,
        dockId: assignedDockId,
        createdAt: new Date()
      });
    });

    // 3. Build Resource-Staff Pairs only for valid CSV assignments
    // This creates the master list for generating valid operation plans
    const resourceStaffPairs: { resourceId: string, staffId: string, dockId: string }[] = [];

    csvStaff.forEach(s => {
      if (s.resourceId) {
        // Find the dock assigned to this resource
        const dockId = assignedDockByResource[s.resourceId];
        if (dockId) {
          // Only add pair if the resource actually belongs to a dock
          resourceStaffPairs.push({
            resourceId: s.resourceId,
            staffId: s.staffId,
            dockId: dockId
          });
        }
      }
    });

    Logger.info(`Loaded ${csvDocks.length} docks, ${physicalResourceDocs.length} resources, and ${resourceStaffPairs.length} valid staff-resource pairs.`);

    // --- Persist Docks and Physical Resources ---

    // Prepare Dock documents
    const dockDocs = csvDocks.map(d => ({
      dockId: d.dockId,
      name: d.name,
      location: d.location,
      createdAt: new Date()
    }));

    // Persist docks and physical resources directly to Mongo so other parts of the app can query them.
    try {
      const docksColl = (mongoConnection as any).collection ? (mongoConnection as any).collection('docks') : (mongoConnection as any).db().collection('docks');
      const prColl = (mongoConnection as any).collection ? (mongoConnection as any).collection('physical_resources') : (mongoConnection as any).db().collection('physical_resources');

      if (dockDocs.length > 0) {
        await docksColl.insertMany(dockDocs);
        Logger.info('Seed: inserted %d dock documents into docks collection', dockDocs.length);
      }
      if (physicalResourceDocs.length > 0) {
        await prColl.insertMany(physicalResourceDocs);
        Logger.info('Seed: inserted %d physical resource documents into physical_resources collection', physicalResourceDocs.length);
      }
    } catch (e) {
      Logger.warn('Seed: failed to insert docks/physical_resources directly: %o', e);
      // Not fatal: operation plans still include dock/resource info; continue
    }

    // Keep operationPlans empty for now; generation moved to after VVEs are persisted so we can link plans to actual VVEs
    const operationPlans: any[] = [];

    // Accumulator for VVEs created from CSV and helper arrays used by seeding logic
    const vesselVisitExecutions: any[] = [];
    // simple list of creator names used for generated userId fields
    const creators = [
      'auto-seed-user-1',
      'auto-seed-user-2',
      'auto-seed-user-3',
      'auto-seed-user-4'
    ];

    // Real Vessels from your Screenshot (Preserved for VVE Generation)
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

    // Helper to pick a VVE status.
    const allowedVveStatuses = ['InProgress', 'Completed', 'Cancelled'];
    const mapVvnToVve = (s?: string): string | undefined => {
      if (!s) return undefined;
      const normalized = s.toString().trim();
      if (allowedVveStatuses.includes(normalized)) return normalized;
      const upper = normalized.toLowerCase();
      if (upper === 'rejected' || upper === 'refused' || upper === 'cancelled' || upper === 'canceled') return 'Cancelled';
      if (upper === 'completed' || upper === 'done') return 'Completed';
      // For Submitted/Approved/InProgress and most VVN statuses, treat as InProgress
      return 'InProgress';
    };
    const chooseRandomStatus = (preferred?: string) => {
      const mapped = mapVvnToVve(preferred);
      if (mapped) return mapped;
      return allowedVveStatuses[Math.floor(Math.random() * allowedVveStatuses.length)];
    };

    // 4. Generate Vessel Visit Executions (Updated with CSV Data)
    // -----------------------------------------------------------------------------

    // CSV data simplified: we only keep vvn, status and vessel index; date fields are generated automatically below
    const csvData = [
      { vvn: '2025-APRAM-000001', status: 'InProgress', vesselIdx: 0 },
      { vvn: '2025-APRAM-000002', status: 'Submitted', vesselIdx: 1 },
      { vvn: '2025-APRAM-000003', status: 'Approved', vesselIdx: 1 },
      { vvn: '2025-APRAM-000004', status: 'Rejected', vesselIdx: 0 },
      { vvn: '2025-APRAM-000005', status: 'Approved', vesselIdx: 1 },
      { vvn: '2025-APRAM-000007', status: 'Approved', vesselIdx: 0 },
      { vvn: '2025-APRAM-000008', status: 'Approved', vesselIdx: 1 },
      { vvn: '2025-APRAM-000009', status: 'Approved', vesselIdx: 2 },
      { vvn: '2025-APRAM-000010', status: 'Approved', vesselIdx: 3 },
      { vvn: '2025-APRAM-000011', status: 'Approved', vesselIdx: 4 },
      { vvn: '2025-APRAM-000012', status: 'Approved', vesselIdx: 5 },
      { vvn: '2025-APRAM-000013', status: 'Approved', vesselIdx: 6 },
      { vvn: '2025-APRAM-000014', status: 'Approved', vesselIdx: 7 },
      { vvn: '2025-APRAM-000015', status: 'Approved', vesselIdx: 8 },
      { vvn: '2025-APRAM-000016', status: 'Approved', vesselIdx: 9 },
      { vvn: '2025-APRAM-000032', status: 'Approved', vesselIdx: 0 },
      { vvn: '2025-APRAM-000033', status: 'Approved', vesselIdx: 1 },
      { vvn: '2025-APRAM-000034', status: 'Approved', vesselIdx: 2 },
      { vvn: '2025-APRAM-000035', status: 'Approved', vesselIdx: 3 },
      { vvn: '2025-APRAM-000036', status: 'Approved', vesselIdx: 4 },
      { vvn: '2025-APRAM-000037', status: 'Approved', vesselIdx: 5 },
      { vvn: '2025-APRAM-000038', status: 'Approved', vesselIdx: 6 },
      { vvn: '2025-APRAM-000039', status: 'Approved', vesselIdx: 7 },
      { vvn: '2025-APRAM-000040', status: 'Approved', vesselIdx: 8 },
      { vvn: '2025-APRAM-000041', status: 'Approved', vesselIdx: 9 },
      { vvn: '2025-APRAM-000052', status: 'Approved', vesselIdx: 0 },
      { vvn: '2025-APRAM-000053', status: 'Approved', vesselIdx: 1 },
      { vvn: '2025-APRAM-000054', status: 'Approved', vesselIdx: 2 },
      { vvn: '2025-APRAM-000055', status: 'Approved', vesselIdx: 3 },
      { vvn: '2025-APRAM-000056', status: 'Approved', vesselIdx: 4 },
      { vvn: '2025-APRAM-000057', status: 'Approved', vesselIdx: 5 },
      { vvn: '2025-APRAM-000058', status: 'Approved', vesselIdx: 6 },
      { vvn: '2025-APRAM-000059', status: 'Approved', vesselIdx: 7 },
      { vvn: '2025-APRAM-000060', status: 'Approved', vesselIdx: 8 },
      { vvn: '2025-APRAM-000061', status: 'Approved', vesselIdx: 9 },
      { vvn: '2025-APRAM-000062', status: 'Approved', vesselIdx: 10 },
      { vvn: '2025-APRAM-000063', status: 'Approved', vesselIdx: 11 },
      { vvn: '2025-APRAM-000064', status: 'Approved', vesselIdx: 0 },
      { vvn: '2025-APRAM-000065', status: 'Approved', vesselIdx: 1 },
      { vvn: '2025-APRAM-000066', status: 'Approved', vesselIdx: 2 },
      { vvn: '2025-APRAM-000082', status: 'Approved', vesselIdx: 0 },
      { vvn: '2025-APRAM-000083', status: 'Approved', vesselIdx: 1 },
      { vvn: '2025-APRAM-000084', status: 'Approved', vesselIdx: 2 },
      { vvn: '2025-APRAM-000085', status: 'Approved', vesselIdx: 3 },
      { vvn: '2025-APRAM-000086', status: 'Approved', vesselIdx: 4 },
      { vvn: '2025-APRAM-000087', status: 'Approved', vesselIdx: 5 },
      { vvn: '2025-APRAM-000088', status: 'Approved', vesselIdx: 6 },
      { vvn: '2025-APRAM-000089', status: 'Approved', vesselIdx: 7 },
      { vvn: '2025-APRAM-000090', status: 'Approved', vesselIdx: 8 },
      { vvn: '2025-APRAM-000091', status: 'Approved', vesselIdx: 9 },
      { vvn: '2025-APRAM-000092', status: 'Approved', vesselIdx: 10 },
      { vvn: '2025-APRAM-000093', status: 'Approved', vesselIdx: 11 },
      { vvn: '2025-APRAM-000094', status: 'Approved', vesselIdx: 0 },
      { vvn: '2025-APRAM-000095', status: 'Approved', vesselIdx: 1 },
      { vvn: '2025-APRAM-000096', status: 'Approved', vesselIdx: 2 },
      { vvn: '2025-APRAM-000097', status: 'Approved', vesselIdx: 3 },
      { vvn: '2025-APRAM-000098', status: 'Approved', vesselIdx: 4 },
      { vvn: '2025-APRAM-000099', status: 'Approved', vesselIdx: 5 },
      { vvn: '2025-APRAM-000100', status: 'Approved', vesselIdx: 6 },
      { vvn: '2025-APRAM-000101', status: 'Approved', vesselIdx: 7 },
      { vvn: '2025-APRAM-000102', status: 'Approved', vesselIdx: 8 },
      { vvn: '2025-APRAM-000103', status: 'Approved', vesselIdx: 9 },
      { vvn: '2025-APRAM-000104', status: 'Approved', vesselIdx: 10 },
      { vvn: '2025-APRAM-000105', status: 'Approved', vesselIdx: 11 },
      { vvn: '2025-APRAM-000106', status: 'Approved', vesselIdx: 0 },
      { vvn: '2025-APRAM-000107', status: 'Approved', vesselIdx: 1 },
      { vvn: '2025-APRAM-000108', status: 'Approved', vesselIdx: 2 },
      { vvn: '2025-APRAM-000109', status: 'Approved', vesselIdx: 3 },
      { vvn: '2025-APRAM-000110', status: 'Approved', vesselIdx: 4 },
      { vvn: '2025-APRAM-000111', status: 'Approved', vesselIdx: 5 }
    ];

    // New helper: ensure any provided date (Date | ISO string | day/month object) results in a Date strictly in the future
    const ensureFutureDate = (input: any): Date => {
      const todayLocal = new Date();
      const todayDateOnly = new Date(todayLocal.getFullYear(), todayLocal.getMonth(), todayLocal.getDate());

      // If input is an object with day/month (CSV style)
      if (input && typeof input === 'object' && input.day !== undefined && input.month !== undefined) {
        let candidate = new Date(todayLocal.getFullYear(), (input.month - 1) || 0, input.day || 1);
        const candidateDateOnly = new Date(candidate.getFullYear(), candidate.getMonth(), candidate.getDate());
        if (candidateDateOnly.getTime() <= todayDateOnly.getTime()) {
          candidate = new Date(candidate.getFullYear() + 1, candidate.getMonth(), candidate.getDate());
        }
        return candidate;
      }

      // If input is a Date or an ISO string, normalize to Date
      let candidate: Date;
      if (input instanceof Date) {
        candidate = new Date(input.getTime());
      } else if (typeof input === 'string') {
        candidate = new Date(input);
        if (isNaN(candidate.getTime())) candidate = new Date();
      } else {
        candidate = new Date();
      }

      // Compare date-only. If candidate is not strictly in the future, advance by one year until it is.
      // This preserves time-of-day for full Date inputs while ensuring the calendar date is in the future.
      let candidateDateOnly = new Date(candidate.getFullYear(), candidate.getMonth(), candidate.getDate());
      while (candidateDateOnly.getTime() <= todayDateOnly.getTime()) {
        candidate.setFullYear(candidate.getFullYear() + 1);
        candidateDateOnly = new Date(candidate.getFullYear(), candidate.getMonth(), candidate.getDate());
      }
      return candidate;
    };

    // Build VVEs from CSV rows but only include those from serial >= 7
    // We'll compute arrival dates relative to today in batches to mimic the C# injector's approach
    const addDays = (d: Date, days: number) => { const n = new Date(d); n.setDate(n.getDate() + days); return n; };
    const filteredRows = [] as any[];
    for (let i = 0; i < csvData.length; i++) {
      const row = csvData[i];
      if (!row) continue;
      const serialMatch = (row.vvn || '').match(/-(\d{6})$/);
      const serialStr = serialMatch?.[1] ?? String(i + 1).padStart(6, '0');
      const serialNum = parseInt(serialStr as string, 10);
      if (isNaN(serialNum)) continue;
      // Only include vvns starting at id 7 (i.e., serial >= 7)
      if (serialNum < 7) continue;
      // Keep the serial and source row for further processing
      filteredRows.push({ row, serialStr, serialNum });
    }

    // Sort by serial number so mapping to day batches is deterministic (independent of CSV day/month fields)
    filteredRows.sort((a, b) => (a.serialNum as number) - (b.serialNum as number));

    // Now compute arrival dates for filtered rows using the same batch layout as the C# injector
    const todayBase = new Date();
    for (let idx = 0; idx < filteredRows.length; idx++) {
      const { row, serialStr } = filteredRows[idx];
      const selectedVessel = realVessels[row.vesselIdx];
      if (!selectedVessel) {
        Logger.warn('seed: selectedVessel undefined for csv filtered row index %d (vesselIdx=%s) - skipping', idx, String(row.vesselIdx));
        continue;
      }

      let offsetDays: number;
      if (idx < 10) {
        // first 10: split into two days
        offsetDays = idx < 5 ? 15 : 16;
      } else if (idx < 20) {
        offsetDays = 20;
      } else if (idx < 35) {
        offsetDays = 25;
      } else {
        offsetDays = 30;
      }

      const arrivalDate = ensureFutureDate(addDays(todayBase, offsetDays));
      const vvnYeared = `${arrivalDate.getFullYear()}-APRAM-${serialStr}`;

      vesselVisitExecutions.push({
        vvnId: vvnYeared,
        vesselIMO: selectedVessel.imo,
        arrivalTime: arrivalDate,
        userId: creators[idx % creators.length],
        status: chooseRandomStatus(row.status)
      });
    }

    // Persist VVEs and collect their generated domainIds (VVE domain ids)
    const vveDomainIds: string[] = [];
    // Map saved VVE domainId -> original vve raw object (contains vesselIMO and arrivalTime)
    const vveMap = new Map<string, any>();
    for (const vveRaw of vesselVisitExecutions) {
      try {
        // Defensive normalization: make sure arrivalTime is a Date strictly in the future
        try {
          if (vveRaw && vveRaw.arrivalTime) {
            const ensured = ensureFutureDate(vveRaw.arrivalTime);
            vveRaw.arrivalTime = ensured;
            // Also ensure the vvnId year matches the computed arrival year
            const serialMatch = (String(vveRaw.vvnId || '')).match(/-(\d{6})$/);
            const serialPart = serialMatch ? serialMatch[1] : null;
            if (serialPart) {
              vveRaw.vvnId = `${ensured.getFullYear()}-APRAM-${serialPart}`;
            }
          }
        } catch (normErr) {
          Logger.debug('seed: failed to normalize vve arrivalTime: %o', normErr);
        }
        const vveDomain = (VveMap as any).toDomainFromDTO ? (VveMap as any).toDomainFromDTO(vveRaw) : VveMap.toDomain(vveRaw);
        if (!vveDomain) {
          Logger.error('VVE mapping returned falsy value for raw VVE: %o', vveRaw);
          continue; // skip this item but continue seeding others
        }
        const savedVve = await vveRepo.save(vveDomain);
        // Informational log for seeded VVE: vvn, chosen status, and generated domain id
        try {
          const arrivalStr = (vveRaw.arrivalTime instanceof Date) ? vveRaw.arrivalTime.toISOString() : String(vveRaw.arrivalTime);
          Logger.info('Seed: created VVE vvn=%s status=%s arrival=%s domainId=%s', vveRaw.vvnId, vveRaw.status, arrivalStr, savedVve.id.toString());
        } catch (logErr) {
          // Logging should never break seeding; swallow but record debug
          Logger.debug('Seed: VVE created but failed to log info: %o', logErr);
        }
        const savedId = savedVve.id.toString();
        vveDomainIds.push(savedId);
        // store mapping so we can generate operation plans tied to this VVE's vessel and day
        vveMap.set(savedId, vveRaw);
      } catch (e) {
        Logger.error('Error saving VVE during seed: %o', e);
        // Continue seeding others even if one fails
      }
    }

    // Generate Operation Plans for each saved VVE (0..3 plans per VVE)
    // Ensure each generated plan references the same vessel IMO and the same day as the VVE arrival
    for (const vveId of vveDomainIds) {
      const vveRaw = vveMap.get(vveId);
      if (!vveRaw || !vveRaw.arrivalTime) continue;

      // random number between 0 and 3 inclusive
      const plansCount = Math.floor(Math.random() * 4);
      for (let j = 0; j < plansCount; j++) {
        // Choose a resource-staff pair VALIDATED against the CSVs.
        // This ensures Strict Hierarchy: Staff -> Assigned Resource -> Assigned Dock
        const pair = resourceStaffPairs.length > 0 ? resourceStaffPairs[Math.floor(Math.random() * resourceStaffPairs.length)] : undefined;

        if (!pair) {
          Logger.warn('seed: no resource/staff pairs available - skipping plan for vve %s', vveId);
          continue;
        }

        // dockId comes strictly from the pair (which came from the Resource->Dock mapping)
        const dock = pair.dockId;

        // create day object matching the VVE arrivalTime
        const arrivalDate = (vveRaw.arrivalTime instanceof Date) ? vveRaw.arrivalTime : new Date(vveRaw.arrivalTime);
        const dayObj = { day: arrivalDate.getDate(), month: arrivalDate.getMonth() + 1, year: arrivalDate.getFullYear() };
        const opType = Math.random() < 0.5 ? 'Loading' : 'Unloading';

        operationPlans.push({
          imo: vveRaw.vesselIMO,
          day: dayObj,
          author: `auto-seed-op-${vveId}-${j + 1}`,
          algorithm: j % 2 === 0 ? 'Heuristic' : 'Genetic',
          docks: [{ dockId: dock }],
          resources: [{ resourceId: pair.resourceId, dockId: dock, assignedStaffId: pair.staffId }],
          staff: [{ staffId: pair.staffId, dockId: dock, assignedResourceId: pair.resourceId }],
          operations: [
            {
              imo: vveRaw.vesselIMO,
              operationType: opType,
              dockId: dock,
              timeWindow: { startHour: 8 + (j % 5), endHour: 10 + (j % 5) },
              assignedResourceId: pair.resourceId,
              assignedStaffId: pair.staffId
            }
          ],
          createdAt: dayObj,
          changeLogs: [],
          groupId: `GP-${String(vveId).slice(-6)}-${j + 1}`
        });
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

    // Create incidents grouped by VVE arrival day so each incident can affect multiple VVEs.
    // Build map: dayKey (YYYY-MM-DD) -> array of vve domain ids
    const vvesByDay = new Map<string, string[]>();
    for (const vveId of vveDomainIds) {
      const raw = vveMap.get(vveId);
      if (!raw || !raw.arrivalTime) continue;
      const at = (raw.arrivalTime instanceof Date) ? raw.arrivalTime : new Date(raw.arrivalTime);
      const dayKey = `${at.getFullYear()}-${String(at.getMonth() + 1).padStart(2, '0')}-${String(at.getDate()).padStart(2, '0')}`;
      const arr = vvesByDay.get(dayKey) ?? [];
      arr.push(vveId);
      vvesByDay.set(dayKey, arr);
    }

    // For each day group create 0..3 incidents. Each incident affects 1..min(4, groupSize) VVEs from that same day.
    for (const [dayKey, groupVves] of vvesByDay.entries()) {
      // number of incidents for this day: 1..3 (ensure more incidents overall)
      const incidentsCount = 1 + Math.floor(Math.random() * 3); // 1..3
      for (let c = 0; c < incidentsCount; c++) {
        if (groupVves.length === 0) continue;

        // choose how many VVEs this incident affects (increase max to 6 for broader impact)
        const maxAffected = Math.min(6, groupVves.length);
        const affectedCount = 1 + Math.floor(Math.random() * maxAffected);

        // pick a random sample of vve ids from the group
        const shuffled = groupVves.slice().sort(() => 0.5 - Math.random());
        const affectedVves = shuffled.slice(0, affectedCount);

        // determine a start time on that day between 08:00 and 20:00
        const sampleVveId = affectedVves[0];
        if (!sampleVveId) continue; // defensive: shouldn't happen but satisfies TS
        const sampleVveRaw = vveMap.get(sampleVveId);
        const arrival = (sampleVveRaw && sampleVveRaw.arrivalTime) ? ((sampleVveRaw.arrivalTime instanceof Date) ? sampleVveRaw.arrivalTime : new Date(sampleVveRaw.arrivalTime)) : new Date();
        const startBase = new Date(arrival.getFullYear(), arrival.getMonth(), arrival.getDate(), 8, 0, 0, 0);
        const minuteOffset = Math.floor(Math.random() * (12 * 60)); // up to 12 hours
        let start = new Date(startBase.getTime() + minuteOffset * 60 * 1000);
        start = ensureFutureDate(start);

        // duration 30..240 minutes
        const durationMin = 30 + Math.floor(Math.random() * 211); // 30..240
        const end = new Date(start.getTime() + durationMin * 60 * 1000);

        const incidentTypeId = incidentTypeIds[Math.floor(Math.random() * incidentTypeIds.length)];
        const severity = severities[Math.floor(Math.random() * severities.length)];
        const description = incidentDescriptions[Math.floor(Math.random() * incidentDescriptions.length)];
        const creatorForIncident = creators[Math.floor(Math.random() * creators.length)];
        const isResolved = Math.random() < 0.4; // slightly less likely to be resolved at creation

        const incidentObj: any = {
          incidentTypeId: incidentTypeId,
          startTime: start,
          severity: severity,
          description: description,
          creatorId: creatorForIncident,
          affectedVves: affectedVves,
          status: isResolved ? 'Resolved' : 'Active',
          duration: durationMin
        };

        if (isResolved) {
          incidentObj.endTime = end;
        }

        incidents.push(incidentObj);
        try {
          Logger.info('Seed: incident prepared day=%s start=%s duration=%d affected=%o', dayKey, start.toISOString(), durationMin, affectedVves);
        } catch (e) {
          Logger.debug('Seed: failed to log prepared incident: %o', e);
        }
      }
    }

    // Additionally, occasionally create cross-day incidents that affect VVEs on adjacent days (25% chance per pair)
    const dayKeys = Array.from(vvesByDay.keys());
    for (let i = 0; i < dayKeys.length - 1; i++) {
      if (Math.random() > 0.25) continue;
      const keyA = dayKeys[i];
      const keyB = dayKeys[i + 1];
      if (!keyA || !keyB) continue;
      const a = vvesByDay.get(keyA) ?? [];
      const b = vvesByDay.get(keyB) ?? [];
      if (a.length === 0 || b.length === 0) continue;
      // affect up to 3 vves across both days
      const pool = a.concat(b);
      const affected = pool.sort(() => 0.5 - Math.random()).slice(0, Math.min(3, pool.length));
      // pick incident time at the midpoint day
      const refId = affected[0];
      if (!refId) continue;
      const refRaw = vveMap.get(refId);
      const refArrival = (refRaw && refRaw.arrivalTime) ? ((refRaw.arrivalTime instanceof Date) ? refRaw.arrivalTime : new Date(refRaw.arrivalTime)) : new Date();
      const start = ensureFutureDate(new Date(refArrival.getFullYear(), refArrival.getMonth(), refArrival.getDate(), 10, 0, 0, 0));
      const durationMin = 60 + Math.floor(Math.random() * 180);
      const end = new Date(start.getTime() + durationMin * 60 * 1000);
      const incidentTypeId = incidentTypeIds[Math.floor(Math.random() * incidentTypeIds.length)];
      const severity = severities[Math.floor(Math.random() * severities.length)];
      const description = incidentDescriptions[Math.floor(Math.random() * incidentDescriptions.length)];
      const creatorForIncident = creators[Math.floor(Math.random() * creators.length)];
      const isResolved = Math.random() < 0.5;
      const incidentObj: any = {
        incidentTypeId,
        startTime: start,
        severity,
        description,
        creatorId: creatorForIncident,
        affectedVves: affected,
        status: isResolved ? 'Resolved' : 'Active',
        duration: durationMin
      };
      if (isResolved) incidentObj.endTime = end;
      incidents.push(incidentObj);
      try {
        Logger.info('Seed: cross-day incident prepared days=%s,%s start=%s duration=%d affected=%o', dayKeys[i], dayKeys[i+1], start.toISOString(), durationMin, affected);
      } catch (e) {
        Logger.debug('Seed: failed to log cross-day incident: %o', e);
      }
    }

    // Generic helper to seed via repo using mapper -> domain -> repo.save
    // Updated: Returns the list of saved IDs
    async function seedViaRepo(repo: any, mapper: any, items: any[], name: string): Promise<string[]> {
      Logger.info(`${name}: seeding ${items.length} items via repo...`);
      let seedCounter = 0;
      const savedIds: string[] = [];

      for (const it of items) {
        let domainObj: any = null;
        try {
          // If seeding incidents, make sure start/end times meet domain constraints at mapping time
          if (name === 'Incident' || name === 'ComplementaryTaskRecord') {
            // Basic time adjustments if needed, similar to incidents
            if (it.startTime && !(it.startTime instanceof Date)) {
              it.startTime = new Date(it.startTime);
            }
            if (name === 'Incident') {
              const nowCheck = new Date();
              const baseMs = nowCheck.getTime() + 5 * 60 * 1000 + (seedCounter * 1000);
              if (it.startTime.getTime() < baseMs) {
                it.startTime = new Date(baseMs);
              }
              if (it.endTime) {
                it.endTime = (it.endTime instanceof Date) ? it.endTime : new Date(it.endTime);
                if (it.endTime.getTime() <= it.startTime.getTime()) {
                  it.endTime = new Date(it.startTime.getTime() + 2 * 60 * 60 * 1000);
                }
              }
              seedCounter++;
            }
          }

          // Prefer mapper.toDomainFromDTO, then mapper.toDomain, otherwise use raw
          // Await mapper calls because many mappers are async and return Promises.
          if (mapper && typeof mapper.toDomainFromDTO === 'function') {
            // toDomainFromDTO may be async
            // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
            domainObj = await mapper.toDomainFromDTO(it);
          } else if (mapper && typeof mapper.toDomain === 'function') {
            // toDomain accepts persistence or DTO shapes and may be async
            // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
            domainObj = await mapper.toDomain(it);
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
          savedIds.push(saved.id.toString());
        } catch (saveErr) {
          Logger.error(`${name}: repo.save error for %o: %o`, it, saveErr);
          throw saveErr;
        }
      }
      return savedIds;
    }

    // Run seeds through repos for all entities
    try {
      const categoryIds = await seedViaRepo(complementaryTaskCategoryRepo, ComplementaryTaskCategoryMap, complementaryTaskCategories, 'ComplementaryTaskCategory');
      await seedViaRepo(incidentTypeRepo, IncidentTypeMap, incidentTypes, 'IncidentType');
      await seedViaRepo(operationPlanRepo, OperationPlanMap, operationPlans, 'OperationPlan');
      // VVEs already created above and their domainIds collected; skip re-seeding them here
      // Seed the generated incidents (use IncidentMap toDomain)
      await seedViaRepo(incidentRepo, IncidentMap, incidents, 'Incident');

      // 6. Generate Complementary Task Records
      // Two tasks per VVE: one Parallel, one Blocking
      const complementaryTasks: any[] = [];

      if (categoryIds.length > 0 && csvStaff.length > 0) {
        const maxStaffPerTask = 3;
        const pickStaffIds = (maxCount: number): string[] => {
          const ids = csvStaff.map(s => s.staffId).filter(Boolean);
          if (ids.length === 0) return [];
          const shuffled = ids.slice().sort(() => 0.5 - Math.random());
          const count = Math.max(1, Math.min(maxCount, shuffled.length));
          return shuffled.slice(0, count);
        };
        for (const vveId of vveDomainIds) {
          const vveRaw = vveMap.get(vveId);
          const arrival = (vveRaw && vveRaw.arrivalTime) ? ((vveRaw.arrivalTime instanceof Date) ? vveRaw.arrivalTime : new Date(vveRaw.arrivalTime)) : new Date();

          // Ensure task times are in the future, shortly after arrival
          const startParallel = ensureFutureDate(new Date(arrival.getTime() + 60 * 60 * 1000)); // 1 hour after arrival
          const startBlocking = ensureFutureDate(new Date(arrival.getTime() + 2 * 60 * 60 * 1000)); // 2 hours after arrival
          const endParallel = new Date(startParallel.getTime() + 90 * 60 * 1000); // 1.5h duration
          const endBlocking = new Date(startBlocking.getTime() + 120 * 60 * 1000); // 2h duration

          // Pick random category and staff (allow multiple staff per task)
          const catIdParallel = categoryIds[Math.floor(Math.random() * categoryIds.length)];
          const catIdBlocking = categoryIds[Math.floor(Math.random() * categoryIds.length)];

          const staffParallelList = pickStaffIds(maxStaffPerTask);
          const staffBlockingList = pickStaffIds(maxStaffPerTask);
          if (staffParallelList.length === 0 || staffBlockingList.length === 0) {
            Logger.warn('Skipping ComplementaryTaskRecord: no staff available');
            continue;
          }

          // Task 1: Parallel (completed)
          complementaryTasks.push({
            taskCategoryId: catIdParallel,
            vveId: vveId,
            createdBy: creators[Math.floor(Math.random() * creators.length)],
            assignedStaff: staffParallelList,
            startTime: startParallel,
            endTime: endParallel,
            status: 'Completed',
            executionMode: 'Parallel',
            notes: `Auto-generated parallel task for VVE ${vveId}`,
            createdAt: new Date(),
            updatedAt: new Date()
          });

          // Task 2: Blocking (completed)
          complementaryTasks.push({
            taskCategoryId: catIdBlocking,
            vveId: vveId,
            createdBy: creators[Math.floor(Math.random() * creators.length)],
            assignedStaff: staffBlockingList,
            startTime: startBlocking,
            endTime: endBlocking,
            status: 'Completed',
            executionMode: 'Blocking',
            notes: `Auto-generated blocking task for VVE ${vveId}`,
            createdAt: new Date(),
            updatedAt: new Date()
          });
        }

        // ComplementaryTaskRecord seeding: construct domain objects directly to avoid depending
        // on ComplementaryTaskRecordMap.toDomainFromDTO (which isn't implemented here).
        try {
          const { ComplementaryTaskRecord } = await import('../domain/ComplementaryTaskRecord/Entities/ComplementaryTaskRecord.js');
          const { TaskStartTime } = await import('../domain/ComplementaryTaskRecord/ValueObjects/TaskStartTime.js');
          const { TaskEndTime } = await import('../domain/ComplementaryTaskRecord/ValueObjects/TaskEndTime.js');
          const { TaskStatus } = await import('../domain/ComplementaryTaskRecord/ValueObjects/TaskStatus.js');
          const { TaskExecutionMode } = await import('../domain/ComplementaryTaskRecord/ValueObjects/TaskExecutionMode.js');

          let createdCount = 0;
          for (const ct of complementaryTasks) {
            try {
              // Normalize times to Date objects
              if (ct.startTime && !(ct.startTime instanceof Date)) ct.startTime = new Date(ct.startTime);
              if (ct.endTime && !(ct.endTime instanceof Date)) ct.endTime = new Date(ct.endTime);

              const startRes = TaskStartTime.create(ct.startTime);
              if (startRes.isFailure) {
                Logger.warn('Skipping ComplementaryTaskRecord due to invalid startTime: %o', ct);
                continue;
              }
              let endVo: any = undefined;
              if (ct.endTime) {
                const endRes = TaskEndTime.create(ct.endTime);
                if (endRes.isFailure) {
                  Logger.warn('Skipping ComplementaryTaskRecord due to invalid endTime: %o', ct);
                  continue;
                }
                endVo = endRes.getValue();
              }

              // Map seed-only "Pending" to domain-supported "Scheduled"
              const statusRaw = ct.status === 'Pending' ? 'Scheduled' : (ct.status || 'Scheduled');
              const statusRes = TaskStatus.create(statusRaw);
              if (statusRes.isFailure) {
                Logger.warn('Skipping ComplementaryTaskRecord due to invalid status: %o', ct);
                continue;
              }
              const execRes = TaskExecutionMode.create(ct.executionMode);
              if (execRes.isFailure) {
                Logger.warn('Skipping ComplementaryTaskRecord due to invalid executionMode: %o', ct);
                continue;
              }

              const domainResult = ComplementaryTaskRecord.create({
                taskCategoryId: ct.taskCategoryId,
                vveId: ct.vveId,
                createdBy: ct.createdBy,
                assignedStaff: ct.assignedStaff || [],
                startTime: startRes.getValue(),
                endTime: endVo,
                status: statusRes.getValue(),
                executionMode: execRes.getValue(),
                notes: ct.notes,
                createdAt: ct.createdAt || new Date(),
                updatedAt: ct.updatedAt || new Date()
              });

              if (domainResult.isFailure) {
                Logger.warn('Skipping ComplementaryTaskRecord due to domain creation failure: %o', domainResult.error);
                continue;
              }

              const saved = await complementaryTaskRecordRepo.save(domainResult.getValue());
              createdCount++;
              Logger.info('ComplementaryTaskRecord: saved seeded record id=%s', saved.id.toString());
            } catch (e) {
              Logger.error('Error saving seeded ComplementaryTaskRecord: %o', e);
            }
          }
          Logger.info('Seed: inserted %d ComplementaryTaskRecord documents via repo', createdCount);
        } catch (e) {
          Logger.error('ComplementaryTaskRecord seeding failed: %o', e);
          return process.exit(1);
        }
      } else {
        Logger.warn('Skipping ComplementaryTaskRecord seeding: No categories or staff available.');
      }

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
