import { Service, Inject } from 'typedi';
import { Document, Model } from 'mongoose';
import type IVveRepo from '../services/IRepos/IVveRepo.js';
import { VesselVisitExecution } from '../domain/VesselVisitExecution/Entities/VesselVisitExecution.js';
import type { IVvePersistence } from '../dataschema/IVvePersistence.js';
import { VveMap } from '../mappers/VveMap.js';
import { UniqueEntityID } from '../core/domain/UniqueEntityID.js';

/**
 * VveRepo is a repository class for managing VesselVisitExecution entities.
 */
@Service()
export default class VveRepo implements IVveRepo {
    constructor(
        @Inject('vesselVisitExecutionSchema') private vveSchema: Model<IVvePersistence & Document>,
        @Inject('logger') private logger: any
    ) {}

    /**
     * Generates the next unique ID for a VesselVisitExecution following the pattern: YEAR-APRAM-VVE000001
     * @private
     * @returns {Promise<string>} The next unique ID.
     */
    private async getNextId(): Promise<string> {
        // Follow VVN ID pattern: YEAR-PORTCODE-SEQUENCE
        // VVN Example: 2025-APRAM-000001
        // VVE Example: 2025-APRAM-VVE000001 (to avoid conflicts with VVNs)
        const currentYear = new Date().getFullYear();
        const portCode = 'APRAM';
        const prefix = `${currentYear}-${portCode}-VVE`;

        // Find documents matching the current year pattern
        const regex = new RegExp(`^${currentYear}-${portCode}-VVE(\\d{6})$`);
        const documents = await this.vveSchema
            .find({ domainId: { $regex: regex } })
            .select('domainId')
            .sort({ domainId: -1 })
            .limit(1)
            .exec();

        let nextNum = 1;
        if (documents && documents.length > 0) {
            const lastDoc = documents[0];
            if (lastDoc && lastDoc.domainId) {
                const lastId = lastDoc.domainId;
                const match = lastId.match(regex);
                if (match && match[1]) {
                    const lastNum = parseInt(match[1], 10);
                    nextNum = lastNum + 1;
                }
            }
        }

        // Format: YYYY-APRAM-VVENNNNNN (6 digits like VVN)
        const formatted = nextNum.toString().padStart(6, '0');
        return `${prefix}${formatted}`;
    }

    /**
     * Checks if a VesselVisitExecution with the given ID exists.
     * @param id The ID to check.
     * @returns {Promise<boolean>} True if exists, false otherwise.
     */
    public async exists(id: string): Promise<boolean> {
        const doc = await this.vveSchema.findOne({ domainId: id }).lean().exec();
        return !!doc;
    }

    /**
     * Saves a VesselVisitExecution to the database. If it exists, it updates it; otherwise, it creates a new entry.
     * @param vve The VesselVisitExecution to save.
     * @returns {Promise<VesselVisitExecution>} The saved VesselVisitExecution.
     */
    public async save(vve: VesselVisitExecution): Promise<VesselVisitExecution> {
        const domainId = vve.id.toString();
        const query = { domainId };
        const doc = await this.vveSchema.findOne(query);

        try {
            if (!doc) {
                const newId = await this.getNextId();
                const created = VesselVisitExecution.create(
                    {
                        vesselIMO: vve.vesselIMO,
                        vvnId: vve.vvnId,
                        arrivalTime: vve.arrivalTime,
                        userId: vve.userId,
                        status: vve.status
                    },
                    new UniqueEntityID(newId)
                );

                if (created.isFailure) {
                    return Promise.reject(new Error(created.error as string));
                }

                const raw = VveMap.toPersistence(created.getValue());

                const createdDoc = await this.vveSchema.create(raw);
                const saved = await this.vveSchema.findOne({ domainId: createdDoc.domainId }).lean().exec();

                if (!saved) {
                    return Promise.reject(new Error('Failed to create VesselVisitExecution'));
                }

                const domain = VveMap.toDomain(saved);
                if (!domain) {
                    return Promise.reject(new Error('Failed to map saved VesselVisitExecution to domain'));
                }
                return domain;
            } else {
                const raw = VveMap.toPersistence(vve);
                await this.vveSchema.updateOne(query, { $set: raw });
                const updated = await this.vveSchema.findOne(query).lean().exec();

                if (!updated) {
                    return Promise.reject(new Error('Failed to update VesselVisitExecution'));
                }

                const domain = VveMap.toDomain(updated);
                if (!domain) {
                    return Promise.reject(new Error('Failed to map updated VesselVisitExecution to domain'));
                }
                return domain;
            }
        } catch (err) {
            this.logger.error('VveRepo.save error: %o', err);
            throw err;
        }
    }

    /**
     * Finds a VesselVisitExecution by its ID.
     * @param id The ID of the VesselVisitExecution.
     * @returns {Promise<VesselVisitExecution | null>} The found VesselVisitExecution or null if not found.
     */
    public async findById(id: string): Promise<VesselVisitExecution | null> {
        const doc = await this.vveSchema.findOne({ domainId: id }).lean().exec();
        if (!doc) return null;
        return VveMap.toDomain(doc);
    }

    /**
     * Finds all VesselVisitExecutions in the database.
     * @returns {Promise<VesselVisitExecution[]>} An array of all VesselVisitExecutions.
     */
    public async findAll(): Promise<VesselVisitExecution[]> {
        const docs = await this.vveSchema.find({}).lean().exec();
        const results: VesselVisitExecution[] = [];
        for (const doc of docs) {
            const domain = VveMap.toDomain(doc);
            if (domain) {
                results.push(domain);
            }
        }
        return results;
    }

    /**
     * Finds VesselVisitExecutions by their VVN ID.
     * @param vvnId The VVN ID to search for.
     * @returns {Promise<VesselVisitExecution[]>} An array of matching VesselVisitExecutions.
     */
    public async findByVvnId(vvnId: string): Promise<VesselVisitExecution[]> {
        const docs = await this.vveSchema.find({ vvnId: vvnId }).lean().exec();
        const results: VesselVisitExecution[] = [];
        for (const doc of docs) {
            const domain = VveMap.toDomain(doc);
            if (domain) {
                results.push(domain);
            }
        }
        return results;
    }

    /**
     * Finds VesselVisitExecutions where the arrival time is within the specified date range.
     * @param startDate The start of the date range.
     * @param endDate The end of the date range.
     * @returns {Promise<VesselVisitExecution[]>} An array of matching VesselVisitExecutions.
     */
    public async findByDateRange(startDate: Date, endDate: Date): Promise<VesselVisitExecution[]> {
        const records = await this.vveSchema.find({
            arrivalTime: {
                $gte: startDate,
                $lte: endDate
            }
        }).lean().exec();

        return records.map(record => VveMap.toDomain(record)).filter(v => v !== null) as VesselVisitExecution[];
    }

    /**
     * Updates the berth information for a specific VesselVisitExecution.
     * @param vveId The ID of the VesselVisitExecution to update.
     * @param dockId The new dock ID.
     * @param actualArrive The actual arrival time as a string.
     * @param timestamp The timestamp of the update as a string.
     * @param userId The ID of the user making the update.
     * @param notes Additional notes for the update.
     * @returns {Promise<VesselVisitExecution | null>} The updated VesselVisitExecution or null if not found.
     */
    public async updateBerthInfo(vveId: string, dockId: string, actualArrive: string, timestamp: string, userId: string,
        notes: string): Promise<VesselVisitExecution | null> {
        const doc = await this.vveSchema.findOne({ domainId: vveId }).exec();
        if (!doc) return null;

        doc.dockId = dockId;
        doc.arrivalTime = new Date(actualArrive);
        // append a log entry with dock snapshot and optional operations snapshot
        const entry: any = {
            timestamp: new Date(timestamp),
            userId: userId,
            notes: notes,
            dockId: dockId,
            operations: doc.operations ? doc.operations.map((o: any) => ({
                imo: o.imo,
                operationType: o.operationType,
                dockId: o.dockId,
                startISO: o.startISO,
                endISO: o.endISO,
                assignedResourceId: o.assignedResourceId,
                assignedStaffId: o.assignedStaffId,
                status: o.status
            })) : []
        };
        if (!doc.log) doc.log = [];
        doc.log.push(entry);

        await doc.save();
        const updatedDoc = await this.vveSchema.findOne({ domainId: vveId }).lean().exec();
        if (!updatedDoc) return null;
        return VveMap.toDomain(updatedDoc);
    }

    /**
     * Updates the operations array for a specific VesselVisitExecution.
     * Replaces the operations array and appends a log entry describing the change.
     */
    public async updateOperations(vveId: string, operations: any[], operatorId: string, notes?: string): Promise<VesselVisitExecution | null> {
        const doc = await this.vveSchema.findOne({ domainId: vveId }).exec();
        if (!doc) return null;

        // Replace operations
        doc.operations = operations;
        // append a log entry capturing the operations update and current dock snapshot
        const timestamp = new Date();
        const entry: any = {
            timestamp,
            userId: operatorId,
            notes: notes ?? `Operations updated by ${operatorId} at ${timestamp.toISOString()}`,
            dockId: doc.dockId,
            operations: operations
        };
        if (!doc.log) doc.log = [];
        doc.log.push(entry);

        await doc.save();
        const updatedDoc = await this.vveSchema.findOne({ domainId: vveId }).lean().exec();
        if (!updatedDoc) return null;
        return VveMap.toDomain(updatedDoc);
    }
}
