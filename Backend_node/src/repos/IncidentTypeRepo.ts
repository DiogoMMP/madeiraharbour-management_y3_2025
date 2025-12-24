import {Service, Inject} from 'typedi';
import {Document, Model} from 'mongoose';
import type IIncidentTypeRepo from '../services/IRepos/IIncidentTypeRepo.js';
import {IncidentType} from '../domain/IncidentType/Entities/IncidentType.js';
import type {IIncidentTypePersistence} from '../dataschema/IIncidentTypePersistence.js';
import {IncidentTypeMap} from '../mappers/IncidentTypeMap.js';
import {UniqueEntityID} from '../core/domain/UniqueEntityID.js';
import {createIdPattern, extractSequenceNumber, generateNextId} from '../utils/IDGenerator_IncidentType.js';

/**
 * Repository implementation for IncidentType aggregate.
 */
@Service()
export default class IncidentTypeRepo implements IIncidentTypeRepo {
    constructor(
        @Inject('incidentTypeSchema') private incidentTypeSchema: Model<IIncidentTypePersistence & Document>,
        @Inject('logger') private logger: any
    ) {
    }

    // Helper: escape regex special chars for exact-case-insensitive match
    private escapeRegExp(input: string): string {
        return input.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    }

    // Helper: ensure candidate parent is not the node itself or any of its descendants
    private async ensureParentIsNotDescendant(candidateParentId: string | null, nodeId: string): Promise<void> {
        if (!candidateParentId) return;

        // Immediate self-parent check
        if (candidateParentId === nodeId) {
            throw new Error('Cannot set parent: an incident type cannot be its own parent');
        }

        // Traverse ancestors of candidateParentId to ensure nodeId is not among them
        let currentCheckId: string | null = candidateParentId;
        const visited = new Set<string>();
        const maxDepth = 1000; // safety guard
        let depth = 0;

        while (currentCheckId && depth < maxDepth) {
            if (visited.has(currentCheckId)) break; // cycle already present in DB, stop
            visited.add(currentCheckId);

            if (currentCheckId === nodeId) {
                throw new Error('Cannot set parent: would create a cycle by assigning a descendant as parent');
            }

            const parentDoc = await this.incidentTypeSchema
                .findOne({ domainId: currentCheckId })
                .select('parentIncidentType.parentIncidentTypeId')
                .lean()
                .exec();

            if (!parentDoc || !parentDoc.parentIncidentType || !parentDoc.parentIncidentType.parentIncidentTypeId) break;

            currentCheckId = parentDoc.parentIncidentType.parentIncidentTypeId;
            depth++;
        }

        if (depth >= maxDepth) {
            throw new Error('Cannot set parent: ancestor chain too deep or malformed');
        }
    }

    /**
     * Acquire a distributed lock using a Mongo collection 'locks'.
     * Attempt to insert a lock document with _id=lockKey.
     * If insert fails with duplicate error (11000), wait for lock release via change streams.
     * Returns the owner token which must be provided to release the lock.
     */
    private async acquireLock(lockKey: string, ttlMs = 30000): Promise<string> {
        const locks = this.incidentTypeSchema.db.collection('locks');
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
        const locks = this.incidentTypeSchema.db.collection('locks');
        try {
            await locks.deleteOne({ _id: lockKey, owner } as any);
        } catch (err) {
            this.logger.debug('releaseLock error for %s: %o', lockKey, err);
        }
    }

    /**
     * Generates next IncidentType ID using counters collection.
     * ID Format: T-INC### (e.g., T-INC001, T-INC002, ...)
     * Uses a distributed counter with lock to avoid duplicate IDs across processes.
     * @private
     */
    private async getNextId(): Promise<string> {
        const prefix = 'T-INC';
        const counterKey = prefix;

        // Find existing documents matching the pattern to determine the current max sequence
        const documents = await this.incidentTypeSchema
            .find({ domainId: { $regex: createIdPattern() } })
            .select('domainId')
            .exec();

        // Determine max sequence among existing documents
        let maxNum = 0;
        for (const doc of documents) {
            const seqNum = extractSequenceNumber(doc.domainId);
            if (seqNum !== null && seqNum > maxNum) {
                maxNum = seqNum;
            }
        }

        // Use an atomic counter document to generate the next sequence number safely across concurrent processes
        const countersCollection = this.incidentTypeSchema.db.collection('id_counters');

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
            return generateNextId(seq - 1);
        } finally {
            await this.releaseLock(`counter-${counterKey}`, lockOwner);
        }
    }

    /**
     * Checks if an IncidentType with the given ID exists.
     * @param id - The IncidentType ID.
     * @return True if exists, false otherwise.
     */
    public async exists(id: string): Promise<boolean> {
        const doc = await this.incidentTypeSchema.findOne({domainId: id}).lean().exec();
        return !!doc;
    }

    /**
     * Saves an IncidentType to the database. Creates new or updates existing.
     * @param incidentType - The IncidentType to save.
     * @return The saved IncidentType.
     */
    public async save(incidentType: IncidentType): Promise<IncidentType> {
        // Save must only create new IncidentTypes. Check uniqueness by name.
        try {
            // Ensure name uniqueness (case-insensitive exact match)
            const nameToCheck = incidentType.name ? (String(incidentType.name.value) || '').trim() : '';
             if (nameToCheck.length === 0) {
                 return Promise.reject(new Error('Name is required'));
             }

             const existingByName = await this.incidentTypeSchema.findOne({
                 name: { $regex: `^${this.escapeRegExp(nameToCheck)}$`, $options: 'i' }
             }).lean().exec();

             if (existingByName) {
                 return Promise.reject(new Error('IncidentType with the same name already exists'));
             }

             // Create new with auto-generated ID
             const newId = await this.getNextId();
             const created = IncidentType.create(
                 {
                     name: incidentType.name,
                     description: incidentType.description,
                     parentIncidentType: incidentType.parentIncidentType,
                     severityLevel: incidentType.severityLevel
                 },
                 new UniqueEntityID(newId)
             );

             if (created.isFailure) return Promise.reject(new Error(created.error as string));

             const raw = IncidentTypeMap.toPersistence(created.getValue());
             try {
                // Use an atomic upsert by name (case-insensitive) to avoid race conditions
                const nameFilter = { name: { $regex: `^${this.escapeRegExp(nameToCheck)}$`, $options: 'i' } };

                const upsertResult = await this.incidentTypeSchema.collection.findOneAndUpdate(
                    nameFilter,
                    { $setOnInsert: raw },
                    { upsert: true, returnDocument: 'after' } as any
                );

                let createdDoc = upsertResult && upsertResult.value ? upsertResult.value as any : null;

                // If the returned document exists but has a different domainId, that means a pre-existing
                // incident type with the same name was found and returned instead of inserting ours.
                if (createdDoc && createdDoc.domainId && createdDoc.domainId !== raw.domainId) {
                    return Promise.reject(new Error('IncidentType with the same name already exists'));
                }

                // If no document was returned (unexpected), try to fetch by domainId as fallback.
                if (!createdDoc) {
                    createdDoc = await this.incidentTypeSchema.findOne({ domainId: raw.domainId }).lean().exec();
                }

                if (!createdDoc) throw new Error('Failed to create IncidentType');

                 const domain = await IncidentTypeMap.toDomain(createdDoc);
                 if (!domain) throw new Error('Failed to map created IncidentType to domain');
                 return domain;
             } catch (err) {
                 return Promise.reject(err);
             }
         } catch (err) {
             this.logger.error('Error saving IncidentType: %o', err);
             return Promise.reject(err);
         }
     }

    /**
     * Updates an existing IncidentType in the database.
     * @param incidentType - The IncidentType to update.
     * @return The updated IncidentType.
     */
    public async update(incidentType: IncidentType): Promise<IncidentType> {
        const domainId = incidentType.id.toString();
        try {
            const raw = IncidentTypeMap.toPersistence(incidentType);

            // check name uniqueness (exclude self)
            const newName = raw.name ? (raw.name as string).trim() : '';
            if (newName.length > 0) {
                const dup = await this.incidentTypeSchema.findOne({
                    name: { $regex: `^${this.escapeRegExp(newName)}$`, $options: 'i' },
                    domainId: { $ne: domainId }
                }).lean().exec();

                if (dup) {
                    return Promise.reject(new Error('Another IncidentType with the same name already exists'));
                }
            }

            const newParentId = raw.parentIncidentType && raw.parentIncidentType.parentIncidentTypeId ? raw.parentIncidentType.parentIncidentTypeId : null;

            // Use helper to validate parent/child relationship (no cycles)
            await this.ensureParentIsNotDescendant(newParentId, domainId);

            const updated = await this.incidentTypeSchema.findOneAndUpdate(
                {domainId},
                {$set: raw},
                {returnDocument: 'after' as any}
            ).lean().exec();

            if (!updated) {
                return Promise.reject(new Error(`IncidentType with id ${domainId} not found`));
            }

            const domain = await IncidentTypeMap.toDomain(updated);
            if (!domain) return Promise.reject(new Error('Failed to map updated IncidentType to domain'));
            return domain;
        } catch (err) {
            this.logger.error('Error updating IncidentType %s: %o', domainId, err);
            return Promise.reject(err);
        }
    }

    /**
     * Finds an IncidentType by its ID.
     * @param id - The IncidentType ID.
     * @return The IncidentType if found, null otherwise.
     */
    public async findById(id: string): Promise<IncidentType | null> {
        const doc = await this.incidentTypeSchema.findOne({domainId: id}).lean().exec();
        if (!doc) return null;
        return IncidentTypeMap.toDomain(doc);
    }

    /**
     * Finds all IncidentTypes.
     * @return Array of IncidentTypes.
     */
    public async findAll(): Promise<IncidentType[]> {
        const docs = await this.incidentTypeSchema.find().sort({domainId: 1}).lean().exec();
        const res: IncidentType[] = [];
        for (const d of docs) {
            const domain = await IncidentTypeMap.toDomain(d);
            if (domain) res.push(domain);
        }
        return res;
    }

    /**
     * Finds IncidentTypes by their parent IncidentType ID.
     * @param parentIncidentTypeId - The parent IncidentType ID.
     * @return Array of IncidentTypes.
     */
    public async findByParent(parentIncidentTypeId: string): Promise<IncidentType[]> {
        const query = {'parentIncidentType.parentIncidentTypeId': parentIncidentTypeId};
        const docs = await this.incidentTypeSchema.find(query).sort({domainId: 1}).lean().exec();
        const res: IncidentType[] = [];
        for (const d of docs) {
            const domain = await IncidentTypeMap.toDomain(d);
            if (domain) res.push(domain);
        }
        return res;
    }

    /**
     * Deletes an IncidentType by its ID (non-cascading).
     * @param id - The IncidentType ID.
     * @return True if deleted, false otherwise.
     */
    public async deleteById(id: string): Promise<boolean> {
        try {
            const res = await this.incidentTypeSchema.deleteOne({domainId: id}).exec();
            return (res.deletedCount || 0) > 0;
        } catch (err) {
            this.logger.error('Error deleting IncidentType by id %s: %o', id, err);
            return Promise.reject(err);
        }
    }

    /**
     * Deletes an IncidentType and all its descendants recursively (cascade delete).
     * Walks the tree depth-first and deletes children before parent.
     * @param id - The IncidentType ID to delete (along with all children).
     * @return Total number of IncidentTypes deleted (including root).
     */
    public async deleteCascade(id: string): Promise<number> {
        try {
            let totalDeleted = 0;

            // Find all direct children
            const children = await this.findByParent(id);

            // Recursively delete each child (and their descendants)
            for (const child of children) {
                const childDeleted = await this.deleteCascade(child.id.toString());
                totalDeleted += childDeleted;
            }

            // Delete the root node itself
            const deleted = await this.deleteById(id);
            if (deleted) totalDeleted++;

            this.logger.silly('Cascade deleted %d incident types starting from %s', totalDeleted, id);
            return totalDeleted;
        } catch (err) {
            this.logger.error('Error cascade deleting IncidentType %s: %o', id, err);
            return Promise.reject(err);
        }
    }
}
