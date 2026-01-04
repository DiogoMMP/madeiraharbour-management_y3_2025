import { Service, Inject } from 'typedi';
import { Document, Model } from 'mongoose';
import type IOperationPlanRepo from '../services/IRepos/IOperationPlanRepo.js';
import { OperationPlan } from '../domain/OperationPlan/Entities/OperationPlan.js';
import type { IOperationPlanPersistence } from '../dataschema/IOperationPlanPersistence.js';
import { OperationPlanMap } from '../mappers/OperationPlanMap.js';
import { UniqueEntityID } from '../core/domain/UniqueEntityID.js';
import config from '../config/index.js';
import { createIdRegexString, extractSequenceNumber } from '../utils/IdGenerator.js';

/**
 * Repository implementation for OperationPlan aggregate.
 * Handles persistence operations using MongoDB through Mongoose.
 * Implements all methods from IOperationPlanRepo interface.
 */
@Service()
export default class OperationPlanRepo implements IOperationPlanRepo {
  constructor(
    @Inject('operationPlanSchema') private operationPlanSchema: Model<IOperationPlanPersistence & Document>,
    @Inject('logger') private logger: any
  ) {}

  // In-process per-key promise queue to serialize access within this Node process
  private inMemoryLocks: Map<string, Promise<void>> = new Map();

  private async runExclusive<T>(key: string, fn: () => Promise<T>): Promise<T> {
    const prev = this.inMemoryLocks.get(key) ?? Promise.resolve();
    let release: () => void;
    const next = new Promise<void>(resolve => { release = resolve; });
    this.inMemoryLocks.set(key, next);
    try {
      await prev;
      return await fn();
    } finally {
      // release and clean up
      release!();
      if (this.inMemoryLocks.get(key) === next) this.inMemoryLocks.delete(key);
    }
  }

  /**
   * Acquire a distributed lock using a Mongo collection 'locks'.
   * Returns the owner token which must be provided to release the lock.
   */
  private async acquireLock(lockKey: string, ttlMs = 30000): Promise<string> {
    const locks = this.operationPlanSchema.db.collection('locks');
    const owner = `${process.pid}-${Date.now()}-${Math.random().toString(36).slice(2,8)}`;
    const expiresAt = new Date(Date.now() + ttlMs);

    // Fast-path: try to create the lock document. If it succeeds, we hold the lock.
    try {
      await locks.insertOne({ _id: lockKey, owner, expiresAt } as any);
      return owner;
    } catch (insErr: any) {
      // If insert failed because of duplicate key, someone else holds the lock. Otherwise, bubble up.
      if (!insErr || insErr.code !== 11000) {
        this.logger.debug('acquireLock unexpected insert error for %s: %o', lockKey, insErr);
        throw insErr;
      }
    }

    // Contention path: wait for lock release using a change stream (queue-like behavior).
    // This implementation requires a MongoDB deployment that supports change streams (replica set / sharded).
    // If change streams are not available, fail fast and instruct to run Mongo with replica set for distributed locking.
    try {
      const pipeline = [
        { $match: { $and: [ { 'ns.coll': locks.collectionName || 'locks' }, { $or: [ { 'operationType': 'delete' }, { 'operationType': 'update' } ] } ] } }
      ];

      const stream = (locks as any).watch(pipeline, { fullDocument: 'updateLookup' });

      // Wait until lock is released or expired; use a promise that listens to the change stream and a max timeout.
      const signaled = await new Promise<boolean>((resolve) => {
        const timeout = setTimeout(() => {
          stream.removeAllListeners('change');
          resolve(false);
        }, Math.min(ttlMs, 60000)); // cap wait to avoid indefinite blocking

        const onChange = (change: any) => {
          try {
             if (change.operationType === 'update') {
              const fd = change.fullDocument;
              if (fd && fd.expiresAt && new Date(fd.expiresAt) < new Date()) {
                clearTimeout(timeout);
                stream.removeListener('change', onChange);
                resolve(true);
              }
            }
          } catch (e) {
            // ignore
          }
        };

        stream.on('change', onChange);
      });

      try { await stream.close(); } catch (e) {}

      if (!signaled) {
        return Promise.reject(new Error('acquireLock: timeout waiting for lock release; ensure MongoDB supports change streams'));
      }

      // After being signaled, attempt conditional takeover once more
      const now = new Date();
      const takeover = await locks.findOneAndUpdate(
        { _id: lockKey, expiresAt: { $lt: now } } as any,
        { $set: { owner, expiresAt } } as any,
        { returnDocument: 'after' } as any
      );
      if (takeover && takeover.value && takeover.value.owner === owner) return owner;
      return Promise.reject(new Error('acquireLock: failed to acquire lock after notification'));
    } catch (csErr) {
      this.logger.error('acquireLock requires MongoDB change streams (replica set). Error: %o', csErr);
      return Promise.reject(new Error('acquireLock failed: change streams not available on this MongoDB deployment; enable replica set or run a single master ID service'));
    }
  }

  /**
   * Release the previously acquired lock. Only removes lock if owner matches.
   */
  private async releaseLock(lockKey: string, owner: string): Promise<void> {
    const locks = this.operationPlanSchema.db.collection('locks');
    try {
      await locks.deleteOne({ _id: lockKey, owner } as any);
    } catch (err) {
      this.logger.debug('releaseLock error for %s: %o', lockKey, err);
    }
  }

  /**
   * Generates the next incremental ID in format PREFIX-YEAR-NNNNN.
   * Example: OP-2025-00001, OP-2025-00002, etc.
   * The sequence resets for each year.
   * @returns The next available ID.
   */
  private async getNextId(useLock = true): Promise<string> {
    const prefix = config.idGeneration.operationPlan.prefix;
    const currentYear = new Date().getFullYear();

    // Find existing documents matching the current year pattern to determine the current max sequence
    const documents = await this.operationPlanSchema
      .find({ domainId: { $regex: createIdRegexString(prefix, currentYear) } })
      .select('domainId')
      .exec();

    // Determine max sequence among existing documents
    let maxNum = 0;
    for (const doc of documents) {
      const seqNum = extractSequenceNumber(doc.domainId, prefix, currentYear);
      if (seqNum !== null && seqNum > maxNum) {
        maxNum = seqNum;
      }
    }

    // Use an atomic counter document to generate the next sequence number safely across concurrent processes
    const counterKey = `${prefix}-${currentYear}`;
    const countersCollection = this.operationPlanSchema.db.collection('id_counters');

    // If no documents exist yet, initialize counter to maxNum (which will be 0) so first increment returns 1
    // If documents exist, initialize the counter to maxNum so the first increment returns maxNum+1
    const initValue = maxNum;

    let lockOwner: string | undefined;
    if (useLock) {
      lockOwner = await this.acquireLock(`counter-${counterKey}`);
    }
    try {
      // First ensure a counter document exists for this key. Use $setOnInsert so existing counter isn't overwritten.
      await countersCollection.findOneAndUpdate(
        { _id: counterKey } as any,
        { $setOnInsert: { seq: initValue } } as any,
        { upsert: true } as any
      );

      // Then atomically increment the sequence and return the new value.
      let incResult = await countersCollection.findOneAndUpdate(
        { _id: counterKey } as any,
        { $inc: { seq: 1 } } as any,
        { returnDocument: 'after' } as any
      );

      let seq = incResult && incResult.value && typeof incResult.value.seq === 'number' ? incResult.value.seq : maxNum + 1;

      // Safety: if the generated domainId already exists (counter out-of-sync), increment again while holding the lock
      // This should not happen if counters are initialized properly, but this protects against duplicates.
      const maxFixAttempts = 100;
      let fixAttempt = 0;
      while (fixAttempt < maxFixAttempts) {
        const padded = seq.toString().padStart(5, '0');
        const candidateId = `${prefix}-${currentYear}-${padded}`;
        const existing = await this.operationPlanSchema.findOne({ domainId: candidateId }).select('_id').lean();
        if (!existing) {
          return candidateId;
        }
        // Candidate already exists; increment counter and retry
        this.logger.warn('[getNextId] counter out-of-sync: %s already exists, incrementing counter', candidateId);
        incResult = await countersCollection.findOneAndUpdate(
          { _id: counterKey } as any,
          { $inc: { seq: 1 } } as any,
          { returnDocument: 'after' } as any
        );
        seq = incResult && incResult.value && typeof incResult.value.seq === 'number' ? incResult.value.seq : seq + 1;
        fixAttempt++;
      }

      throw new Error('Unable to generate unique OperationPlan domainId after multiple attempts');
    } finally {
      if (lockOwner) await this.releaseLock(`counter-${counterKey}`, lockOwner);
    }
  }

  /**
   * Checks if an OperationPlan exists by its domain ID.
   * @param id - The OperationPlan domain ID.
   * @returns True if the plan exists, false otherwise.
   */
  public async exists(id: string): Promise<boolean> {
    const query = { domainId: id };
    const document = await this.operationPlanSchema.findOne(query);
    return !!document;
  }

  /**
   * Saves an OperationPlan to the database.
   * If it already exists, updates it; otherwise, creates a new record with incremental ID.
   * @param operationPlan - The OperationPlan to save.
   * @returns The saved OperationPlan with the assigned ID.
   */
  public async save(operationPlan: OperationPlan): Promise<OperationPlan> {
    const currentId = operationPlan.id.toString();
    const query = { domainId: currentId };
    const document = await this.operationPlanSchema.findOne(query);

    try {
      if (document === null) {
        // Serialize creation per counterKey in-process and across processes.
        const prefix = config.idGeneration.operationPlan.prefix;
        const currentYear = new Date().getFullYear();
        const counterKey = `${prefix}-${currentYear}`;

        return this.runExclusive(counterKey, async () => {
          const lockOwner = await this.acquireLock(`counter-${counterKey}`);
          try {
            // Try creating with new IDs multiple times to handle rare duplicate-key races
            const maxAttempts = 5;
            for (let attempt = 1; attempt <= maxAttempts; attempt++) {
              // getNextId without internal locking since we already hold the counter lock
              const newId = await this.getNextId(false);

              // Ensure groupId is assigned: if domain object lacks one, generate next group id
              const domainGroupId = (operationPlan as any).props.groupId;
              const assignedGroupId = domainGroupId ?? await this.getNextGroupId(false);

              // Create the OperationPlan with the new incremental ID (include groupId)
              const operationPlanWithNewId = OperationPlan.create(
                {
                  imo: operationPlan.imo,
                  day: operationPlan.day,
                  author: operationPlan.author,
                  algorithm: operationPlan.algorithm,
                  docks: operationPlan.docks,
                  resources: operationPlan.resources,
                  staff: operationPlan.staff,
                  operations: operationPlan.operations,
                  createdAt: operationPlan.createdAt,
                  groupId: assignedGroupId
                },
                new UniqueEntityID(newId)
              );

              if (operationPlanWithNewId.isFailure) {
                return Promise.reject(new Error(`Failed to create OperationPlan with new ID: ${operationPlanWithNewId.error}`));
              }

              const rawOperationPlan = OperationPlanMap.toPersistence(operationPlanWithNewId.getValue());
              try {
                // Use the underlying collection to perform an atomic upsert: setOnInsert will insert only if domainId doesn't exist
                const upsertResult = await this.operationPlanSchema.collection.findOneAndUpdate(
                  { domainId: rawOperationPlan.domainId },
                  { $setOnInsert: rawOperationPlan },
                  { upsert: true, returnDocument: 'after' } as any
                );

                const lastErr = (upsertResult as any).lastErrorObject as any;
                const alreadyExisted = lastErr && lastErr.updatedExisting === true;

                if (alreadyExisted) {
                  // Someone else inserted the same domainId concurrently; retry with next sequence
                  this.logger.warn('Upsert returned existing document for domainId %s (attempt %d/%d). Retrying...', rawOperationPlan.domainId, attempt, maxAttempts);
                  if (attempt === maxAttempts) {
                    return Promise.reject(new Error('Duplicate domainId and max retries reached'));
                  }
                  continue;
                }

                // Ensure we have a full persistence document; some drivers may return minimal value, so fetch directly if needed
                let createdDocument = upsertResult.value as any;
                if (!createdDocument || !createdDocument.domainId || !createdDocument.createdAt || !createdDocument.day) {
                  // fetch the document from the collection to ensure all fields are present
                  createdDocument = await this.operationPlanSchema.findOne({ domainId: rawOperationPlan.domainId }).lean().exec();
                }

                if (!createdDocument) {
                  this.logger.warn('Upsert did not return a document and findOne returned null for domainId %s (attempt %d/%d). Retrying...', rawOperationPlan.domainId, attempt, maxAttempts);
                  if (attempt === maxAttempts) return Promise.reject(new Error('Failed to retrieve created OperationPlan after upsert'));
                  continue;
                }

                const domainResult = await OperationPlanMap.toDomain(createdDocument);
                if (domainResult === null) {
                  // Mapping failed (invalid persistence shape). Log and retry (it might be transient); otherwise fail.
                  this.logger.error('Failed to map created OperationPlan to domain for domainId %s: %o', rawOperationPlan.domainId, createdDocument);
                  if (attempt === maxAttempts) return Promise.reject(new Error('Failed to map created OperationPlan to domain'));
                  continue;
                }
                return domainResult;
              } catch (err: any) {
                const isDuplicateDomainId = err && (err.code === 11000 || (err.errorResponse && err.errorResponse.code === 11000)) && err.keyValue && err.keyValue.domainId;
                if (isDuplicateDomainId) {
                  this.logger.warn('Duplicate domainId detected during create (attempt %d/%d). Retrying with next ID...', attempt, maxAttempts);
                  if (attempt === maxAttempts) {
                    return Promise.reject(err);
                  }
                  continue;
                }
                return Promise.reject(err);
              }
            }
          } finally {
            await this.releaseLock(`counter-${counterKey}`, lockOwner);
          }
          // Shouldn't reach here
          return Promise.reject(new Error('Failed to create OperationPlan after multiple attempts'));
        });
      } else {
        // Update existing record (keep the same ID)
        const rawOperationPlan = OperationPlanMap.toPersistence(operationPlan);
        document.day = rawOperationPlan.day;
        document.author = rawOperationPlan.author;
        document.algorithm = rawOperationPlan.algorithm;
        document.docks = rawOperationPlan.docks;
        document.resources = rawOperationPlan.resources;
        document.staff = rawOperationPlan.staff;
        document.operations = rawOperationPlan.operations;
        document.createdAt = rawOperationPlan.createdAt;
        document.changeLogs = rawOperationPlan.changeLogs;
        await document.save();
        return operationPlan;
      }
    } catch (err) {
      this.logger.error('Error saving OperationPlan: %o', err);
      return Promise.reject(err);
    }
  }

  /**
   * Computes next groupId in format GP-<n> by checking existing groupIds in DB and using a counter.
   */
  private async getNextGroupId(useLock = true): Promise<string> {
    // Look for existing groupIds with prefix GP-<number>
    const docs = await this.operationPlanSchema.find({ groupId: { $regex: '^GP-\\d+$' } }).select('groupId').lean().exec();
    let maxNum = 0;
    for (const d of docs) {
      const gid: string | undefined = d.groupId;
      if (!gid) continue;
      const m = gid.match(/^GP-(\d+)$/);
      if (m && m[1]) {
        const n = parseInt(m[1], 10);
        if (!isNaN(n) && n > maxNum) maxNum = n;
      }
    }

    const countersCollection = this.operationPlanSchema.db.collection('group_counters');
    const counterKey = 'GP';

    let lockOwner: string | undefined;
    if (useLock) {
      lockOwner = await this.acquireLock(`counter-${counterKey}`);
    }
    try {
      await countersCollection.findOneAndUpdate(
        { _id: counterKey } as any,
        { $setOnInsert: { seq: maxNum } } as any,
        { upsert: true } as any
      );

      const incResult = await countersCollection.findOneAndUpdate(
        { _id: counterKey } as any,
        { $inc: { seq: 1 } } as any,
        { returnDocument: 'after' } as any
      );

      const seq = incResult && incResult.value && typeof incResult.value.seq === 'number' ? incResult.value.seq : maxNum + 1;
      return `GP-${seq}`;
    } finally {
      if (lockOwner) await this.releaseLock(`counter-${counterKey}`, lockOwner);
    }
  }

  /**
   * Saves multiple OperationPlans and assigns them a shared groupId.
   * If groupId is not provided, compute next groupId and assign it.
   */
  public async saveManyWithGroup(operationPlans: OperationPlan[], groupId?: string): Promise<OperationPlan[]> {
    const assignedGroupId = groupId ?? await this.getNextGroupId();
    const saved: OperationPlan[] = [];
    for (const opPlan of operationPlans) {
      // assign groupId to the domain props (mutate props directly)
      (opPlan as any).props.groupId = assignedGroupId;
      const savedPlan = await this.save(opPlan);
      saved.push(savedPlan);
    }
    return saved;
  }

  /**
   * Finds an OperationPlan by its domain ID.
   * @param id - The OperationPlan domain ID (e.g., "OP-2025-00001").
   * @returns The OperationPlan or null if not found.
   */
  public async findById(id: string): Promise<OperationPlan | null> {
    const query = { domainId: id };
    const document = await this.operationPlanSchema.findOne(query);
    if (!document) {
      return null;
    }
    return OperationPlanMap.toDomain(document);
  }

  /**
   * Finds all OperationPlans.
   * @returns Array of all OperationPlans.
   */
  public async findAll(): Promise<OperationPlan[]> {
    const documents = await this.operationPlanSchema.find().sort({ domainId: 1 }).exec();
    const results: OperationPlan[] = [];
    for (const doc of documents) {
      const domain = await OperationPlanMap.toDomain(doc);
      if (domain) {
        results.push(domain);
      }
    }
    return results;
  }

  /**
   * Finds OperationPlans for a specific day (US 4.1.5).
   * @param day - Day of month (1-31).
   * @param month - Month (1-12).
   * @param year - Year (e.g., 2025).
   * @returns Array of OperationPlans for that day.
   */
  public async findByDay(day: number, month: number, year: number): Promise<OperationPlan[]> {
    const query = {
      'day.day': day,
      'day.month': month,
      'day.year': year
    };
    const documents = await this.operationPlanSchema.find(query).sort({ domainId: 1 }).exec();
    const results: OperationPlan[] = [];
    for (const doc of documents) {
      const domain = await OperationPlanMap.toDomain(doc);
      if (domain) {
        results.push(domain);
      }
    }
    return results;
  }

  /**
   * Deletes all OperationPlans for a specific day (US 4.1.5).
   * Used when regenerating plans for a day.
   * @param day - Day of month (1-31).
   * @param month - Month (1-12).
   * @param year - Year (e.g., 2025).
   * @returns Number of deleted plans.
   */
  public async deleteByDay(day: number, month: number, year: number): Promise<number> {
    const query = {
      'day.day': day,
      'day.month': month,
      'day.year': year
    };
    try {
      const result = await this.operationPlanSchema.deleteMany(query).exec();
      this.logger.info(`Deleted ${result.deletedCount} operation plans for date ${year}-${month}-${day}`);
      return result.deletedCount || 0;
    } catch (err) {
      this.logger.error('Error deleting operation plans by day: %o', err);
      return Promise.reject(err);
    }
  }

  /**
   * Deletes all OperationPlans for a specific day and dock.
   * Used when regenerating plans for a day/dock combination.
   * @param day - Day of month (1-31).
   * @param month - Month (1-12).
   * @param year - Year (e.g., 2025).
   * @param dockId - The dock ID to filter by.
   * @returns Number of deleted plans.
   */
  public async deleteByDayAndDock(day: number, month: number, year: number, dockId: string): Promise<number> {
    const query = {
      'day.day': day,
      'day.month': month,
      'day.year': year,
      'dock': dockId
    };
    try {
      const result = await this.operationPlanSchema.deleteMany(query).exec();
      this.logger.info(`Deleted ${result.deletedCount} operation plans for date ${year}-${month}-${day} and dock ${dockId}`);
      return result.deletedCount || 0;
    } catch (err) {
      this.logger.error('Error deleting operation plans by day and dock: %o', err);
      return Promise.reject(err);
    }
  }

  /**
   * Finds OperationPlans within a date range.
   * @param startDate - Start date.
   * @param endDate - Optional end date. If not provided, only the startDate is used.
   * @returns Array of OperationPlans within the date range.
   */
  public async findByDateRange(startDate: Date, endDate?: Date): Promise<OperationPlan[]> {
    const startDay = startDate.getDate();
    const startMonth = startDate.getMonth() + 1;
    const startYear = startDate.getFullYear();

    const query: any = {
      $or: []
    };

    const endDay = endDate ? endDate.getDate() : startDate.getDate();
    const endMonth = endDate ? endDate.getMonth() + 1 : startDate.getMonth() + 1;
    const endYear = endDate ? endDate.getFullYear() : startDate.getFullYear();

    for (let year = startYear; year <= endYear; year++) {
        const monthStart = (year === startYear) ? startMonth : 1;
        const monthEnd = (year === endYear) ? endMonth : 12;

        for (let month = monthStart; month <= monthEnd; month++) {
            const dayStart = (year === startYear && month === startMonth) ? startDay : 1;
            const dayEnd = (year === endYear && month === endMonth) ? endDay : 31;

            query.$or.push({
                'day.year': year,
                'day.month': month,
                'day.day': { $gte: dayStart, $lte: dayEnd }
            });
        }
    }
    const documents = await this.operationPlanSchema.find(query).sort({ domainId: 1 }).exec();
    const results: OperationPlan[] = [];
    for (const doc of documents) {
      const domain = await OperationPlanMap.toDomain(doc);
      if (domain) {
        results.push(domain);
      }
    }
    return results;
  }

  /**
   * Finds OperationPlans by IMO number.
   * @param imo - The IMO number.
   * @returns Array of OperationPlans for the given IMO.
   */
  public async findByIMO(imo: string): Promise<OperationPlan[]> {
    const query = { imo: imo };
    const documents = await this.operationPlanSchema.find(query).sort({ domainId: 1 }).exec();
    const results: OperationPlan[] = [];
    for (const doc of documents) {
      const domain = await OperationPlanMap.toDomain(doc);
      if (domain) {
        results.push(domain);
      }
    }
    return results;
  }


    /**
     * Gets all distinct IMO numbers from all operation plans.
     * @returns Array of unique IMO numbers that have operation plans.
     */
    public async findAllDistinctIMOs(): Promise<string[]> {
        try {
            const distinctIMOs = await this.operationPlanSchema.distinct('imo').exec();
            return distinctIMOs.filter((imo: string) => imo && imo.trim().length > 0);
        } catch (err) {
            this.logger.error('Error getting distinct IMOs: %o', err);
            return Promise.reject(err);
        }
    }


}
