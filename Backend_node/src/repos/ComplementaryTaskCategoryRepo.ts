import {Service, Inject} from 'typedi';
import {Document, Model} from 'mongoose';
import {ComplementaryTaskCategory} from '../domain/ComplementaryTaskCategory/Entities/ComplementaryTaskCategory.js';
import type {IComplementaryTaskCategoryPersistence} from '../dataschema/IComplementaryTaskCategory.js';
import {ComplementaryTaskCategoryMap} from '../mappers/ComplementaryTaskCategoryMap.js';
import {UniqueEntityID} from '../core/domain/UniqueEntityID.js';
import {createIdPattern, extractSequenceNumber, generateNextId} from '../utils/IDGenerator_3Digits.js';
import type IComplementaryTaskCategoryRepo from "../services/IRepos/IComplementaryTaskCategoryRepo.js";

/**
 * Repository implementation for ComplementaryTaskCategory aggregate.
 */
@Service()
export default class ComplementaryTaskCategoryRepo implements IComplementaryTaskCategoryRepo {
    constructor(
        @Inject('complementaryTaskCategorySchema') private complementaryTaskCategorySchema: Model<IComplementaryTaskCategoryPersistence & Document>,
        @Inject('logger') private logger: any
    ) {
    }

    // Helper: escape regex special chars for exact-case-insensitive match
    private escapeRegExp(input: string): string {
        return input.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    }

    /**
     * Acquire a distributed lock using a Mongo collection 'locks'.
     * Attempt to insert a lock document with _id=lockKey.
     * If insert fails with duplicate error (11000), wait for lock release via change streams.
     * Returns the owner token which must be provided to release the lock.
     */
    private async acquireLock(lockKey: string, ttlMs = 30000): Promise<string> {
        const locks = this.complementaryTaskCategorySchema.db.collection('locks');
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
        try {
            const pipeline = [
                { $match: { $and: [ { 'ns.coll': locks.collectionName || 'locks' }, { $or: [ { 'operationType': 'delete' }, { 'operationType': 'update' } ] } ] } }
            ];

            const stream = (locks as any).watch(pipeline, { fullDocument: 'updateLookup' });

            const signaled = await new Promise<boolean>((resolve) => {
                const timeout = setTimeout(() => {
                    stream.removeAllListeners('change');
                    resolve(false);
                }, Math.min(ttlMs, 60000));

                const onChange = (change: any) => {
                    try {
                        if (change.operationType === 'delete') {
                            clearTimeout(timeout);
                            stream.removeListener('change', onChange);
                            resolve(true);
                        }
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
        const locks = this.complementaryTaskCategorySchema.db.collection('locks');
        try {
            await locks.deleteOne({ _id: lockKey, owner } as any);
        } catch (err) {
            this.logger.debug('releaseLock error for %s: %o', lockKey, err);
        }
    }

    /**
     * Generates next ComplementaryTaskCategory ID using counters collection.
     * ID Format: CTC### (e.g., CTC001)
     * Uses a distributed counter with lock to avoid duplicate IDs across processes.
     * @private
     */
    private async getNextId(): Promise<string> {
        const prefix = 'CTC';
        const counterKey = prefix;

        // Find existing documents matching the pattern to determine the current max sequence
        const documents = await this.complementaryTaskCategorySchema
            .find({ domainId: { $regex: createIdPattern(prefix) } })
            .select('domainId')
            .exec();

        // Determine max sequence among existing documents
        let maxNum = 0;
        for (const doc of documents) {
            const seqNum = extractSequenceNumber(doc.domainId, prefix);
            if (seqNum !== null && seqNum > maxNum) {
                maxNum = seqNum;
            }
        }

        // Use an atomic counter document to generate the next sequence number safely across concurrent processes
        const countersCollection = this.complementaryTaskCategorySchema.db.collection('id_counters');

        // Initialize counter to maxNum so first increment returns maxNum+1
        const initValue = maxNum;

        const lockOwner = await this.acquireLock(`counter-${counterKey}`);
        try {
            // First ensure a counter document exists for this key. Use $setOnInsert so existing counter isn't overwritten.
            await countersCollection.findOneAndUpdate(
                { _id: counterKey } as any,
                { $setOnInsert: { seq: initValue } } as any,
                { upsert: true } as any
            );

            // Then atomically increment the sequence and return the new value.
            const incResult = await countersCollection.findOneAndUpdate(
                { _id: counterKey } as any,
                { $inc: { seq: 1 } } as any,
                { returnDocument: 'after' } as any
            );

            const seq = incResult && incResult.value && typeof incResult.value.seq === 'number'
                ? incResult.value.seq
                : maxNum + 1;

            // Format: T-INC###
            return generateNextId(seq - 1, prefix);
        } finally {
            await this.releaseLock(`counter-${counterKey}`, lockOwner);
        }
    }

    /**
     * Checks if a ComplementaryTaskCategory with the given ID exists.
     * @param id - The category ID.
     * @return True if exists, false otherwise.
     */
    public async exists(id: string): Promise<boolean> {
        const doc = await this.complementaryTaskCategorySchema.findOne({domainId: id}).lean().exec();
        return !!doc;
    }

    /**
     * Saves a ComplementaryTaskCategory to the database (create only).
     * Ensures name uniqueness (case-insensitive) and generates a new domainId.
     */
    public async save(category: ComplementaryTaskCategory): Promise<ComplementaryTaskCategory> {
        // Save must only create new ComplementaryTaskCategories. Check uniqueness by name.
        try {
            // Ensure name uniqueness (case-insensitive exact match)
            const nameToCheck = category.name ? (String(category.name.value) || '').trim() : '';
             if (nameToCheck.length === 0) {
                 return Promise.reject(new Error('Name is required'));
             }

             const existingByName = await this.complementaryTaskCategorySchema.findOne({
                 name: { $regex: `^${this.escapeRegExp(nameToCheck)}$`, $options: 'i' }
             }).lean().exec();

             if (existingByName) {
                 return Promise.reject(new Error('ComplementaryTaskCategory with the same name already exists'));
             }

             // Create new with auto-generated ID
             const newId = await this.getNextId();
             const created = ComplementaryTaskCategory.create(
                 {
                     name: category.name,
                     description: category.description,
                     duration: category.duration
                 },
                 new UniqueEntityID(newId)
             );

             if (created.isFailure) return Promise.reject(new Error(created.error as string));

             const raw = ComplementaryTaskCategoryMap.toPersistence(created.getValue());
             try {
                // Use an atomic upsert by name (case-insensitive) to avoid race conditions
                const nameFilter = { name: { $regex: `^${this.escapeRegExp(nameToCheck)}$`, $options: 'i' } };

                const upsertResult = await this.complementaryTaskCategorySchema.collection.findOneAndUpdate(
                    nameFilter,
                    { $setOnInsert: raw },
                    { upsert: true, returnDocument: 'after' } as any
                );

                let createdDoc = upsertResult && upsertResult.value ? upsertResult.value as any : null;

                // If the returned document exists but has a different domainId, that means a pre-existing
                // complementary task category with the same name was found and returned instead of inserting ours.
                if (createdDoc && createdDoc.domainId && createdDoc.domainId !== raw.domainId) {
                    return Promise.reject(new Error('ComplementaryTaskCategory with the same name already exists'));
                }

                // If no document was returned (unexpected), try to fetch by domainId as fallback.
                if (!createdDoc) {
                    createdDoc = await this.complementaryTaskCategorySchema.findOne({ domainId: raw.domainId }).lean().exec();
                }

                if (!createdDoc) throw new Error('Failed to create ComplementaryTaskCategory');

                 const domain = await ComplementaryTaskCategoryMap.toDomain(createdDoc);
                 if (!domain) throw new Error('Failed to map created ComplementaryTaskCategory to domain');
                 return domain;
             } catch (err) {
                 return Promise.reject(err);
             }
         } catch (err) {
             this.logger.error('Error saving ComplementaryTaskCategory: %o', err);
             return Promise.reject(err);
         }
     }

    /**
     * Updates an existing ComplementaryTaskCategory in the database.
     */
    public async update(category: ComplementaryTaskCategory): Promise<ComplementaryTaskCategory> {
        const domainId = category.id.toString();
        try {
            const raw = ComplementaryTaskCategoryMap.toPersistence(category);

            // check name uniqueness (exclude self)
            const newName = raw.name ? (raw.name as string).trim() : '';
            if (newName.length > 0) {
                const dup = await this.complementaryTaskCategorySchema.findOne({
                    name: { $regex: `^${this.escapeRegExp(newName)}$`, $options: 'i' },
                    domainId: { $ne: domainId }
                }).lean().exec();

                if (dup) {
                    return Promise.reject(new Error('Another ComplementaryTaskCategory with the same name already exists'));
                }
            }

            const updated = await this.complementaryTaskCategorySchema.findOneAndUpdate(
                {domainId},
                {$set: raw},
                {returnDocument: 'after' as any}
            ).lean().exec();

            if (!updated) {
                return Promise.reject(new Error(`ComplementaryTaskCategory with id ${domainId} not found`));
            }

            const domain = await ComplementaryTaskCategoryMap.toDomain(updated);
            if (!domain) return Promise.reject(new Error('Failed to map updated ComplementaryTaskCategory to domain'));
            return domain;
        } catch (err) {
            this.logger.error('Error updating ComplementaryTaskCategory %s: %o', domainId, err);
            return Promise.reject(err);
        }
    }

    /**
     * Finds a ComplementaryTaskCategory by its ID.
     */
    public async findById(id: string): Promise<ComplementaryTaskCategory | null> {
        const doc = await this.complementaryTaskCategorySchema.findOne({domainId: id}).lean().exec();
        if (!doc) return null;
        return ComplementaryTaskCategoryMap.toDomain(doc);
    }

    /**
     * Finds all ComplementaryTaskCategories.
     */
    public async findAll(): Promise<ComplementaryTaskCategory[]> {
        const docs = await this.complementaryTaskCategorySchema.find().sort({domainId: 1}).lean().exec();
        const res: ComplementaryTaskCategory[] = [];
        for (const d of docs) {
            const domain = await ComplementaryTaskCategoryMap.toDomain(d);
            if (domain) res.push(domain);
        }
        return res;
    }

    /**
     * Deletes a ComplementaryTaskCategory by its ID.
     * @param id - The category ID.
     * @returns True if deleted, false otherwise.
     */
    public async deleteById(id: string): Promise<boolean> {
        try {
            const res = await this.complementaryTaskCategorySchema.deleteOne({domainId: id}).exec();
            return (res.deletedCount || 0) > 0;
        } catch (err) {
            this.logger.error('Error deleting ComplementaryTaskCategory by id %s: %o', id, err);
            return Promise.reject(err);
        }
    }

    /**
     * Finds a ComplementaryTaskCategory by its name (case-insensitive exact match).
     * @param name - The category name to search for.
     */
    public async findByName(name: string): Promise<ComplementaryTaskCategory | null> {
        const nameToCheck = (name || '').trim();
        if (nameToCheck.length === 0) return null;
        const doc = await this.complementaryTaskCategorySchema.findOne({
            name: { $regex: `^${this.escapeRegExp(nameToCheck)}$`, $options: 'i' }
        }).lean().exec();
        if (!doc) return null;
        return ComplementaryTaskCategoryMap.toDomain(doc);
    }
}
