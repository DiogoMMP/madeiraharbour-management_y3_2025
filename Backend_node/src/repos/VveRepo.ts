import { Service, Inject } from 'typedi';
import { Document, Model } from 'mongoose';
import type IVveRepo from '../services/IRepos/IVveRepo.js';
import { VesselVisitExecution } from '../domain/VesselVisitExecution/VesselVisitExecution.js';
import type { IVvePersistence } from '../dataschema/IVvePersistence.js';
import { VveMap } from '../mappers/VveMap.js';
import { UniqueEntityID } from '../core/domain/UniqueEntityID.js';

@Service()
export default class VveRepo implements IVveRepo {
    constructor(
        @Inject('vesselVisitExecutionSchema') private vveSchema: Model<IVvePersistence & Document>,
        @Inject('logger') private logger: any
    ) {}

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

    public async exists(id: string): Promise<boolean> {
        const doc = await this.vveSchema.findOne({ domainId: id }).lean().exec();
        return !!doc;
    }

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

    public async findById(id: string): Promise<VesselVisitExecution | null> {
        const doc = await this.vveSchema.findOne({ domainId: id }).lean().exec();
        if (!doc) return null;
        return VveMap.toDomain(doc);
    }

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
}