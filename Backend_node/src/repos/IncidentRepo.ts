import { Service, Inject } from 'typedi';
import { Model, Document } from 'mongoose';
import type IIncidentRepo from '../services/IRepos/IIncidentRepo.js';
import { Incident } from '../domain/Incident/Entities/Incident.js';
import { IncidentMap } from '../mappers/IncidentMap.js';
import type {IIncidentPersistence} from '../dataschema/IIncidentPersistence.js';
import config from '../config/index.js';
import { createIdRegexString, extractSequenceNumber, generateNextId } from '../utils/IdGenerator.js';

/**
 * Repository implementation for Incident aggregate.
 *
 * Responsibilities:
 * - Persist and retrieve Incident domain objects from MongoDB
 * - Provide specialized query helpers used by service layer for filters
 */
@Service()
export default class IncidentRepo implements IIncidentRepo {
  constructor(
    @Inject('incidentSchema') private incidentSchema: Model<IIncidentPersistence & Document>,
    @Inject('logger') private logger: any
  ) {}

  /**
   * Check if an incident exists by its domain ID
   */
  public async exists(t: Incident): Promise<boolean> {
    const idX = (t.id as any).toValue();
    const query = { domainId: idX };
    const incidentDocument = await this.incidentSchema.findOne(query);
    return !!incidentDocument;
  }

  /**
   * Generate the next domainId for incidents in format PREFIX-YEAR-NNNNN (e.g., INC-2025-00001)
   */
  private async getNextId(): Promise<string> {
    const prefix = config.idGeneration.incident.prefix || 'INC';
    const year = new Date().getFullYear();

    // Find existing documents for current year to compute max sequence
    const docs = await this.incidentSchema.find({ domainId: { $regex: createIdRegexString(prefix, year) } }).select('domainId').exec();
    let maxNum = 0;
    for (const d of docs) {
      const seq = extractSequenceNumber(d.domainId, prefix, year);
      if (seq !== null && seq > maxNum) maxNum = seq;
    }

    const counterKey = `${prefix}-${year}`;
    const counters = this.incidentSchema.db.collection('id_counters');

    // First ensure counter document exists (set to maxNum if inserting)
    this.logger.debug('IncidentRepo.getNextId: ensuring counter %s exists with init=%d', counterKey, maxNum);
    await counters.findOneAndUpdate(
      { _id: counterKey } as any,
      { $setOnInsert: { seq: maxNum } } as any,
      { upsert: true, returnDocument: 'after' } as any
    );

    // Then atomically increment and retrieve the new value
    const incRes = await counters.findOneAndUpdate(
      { _id: counterKey } as any,
      { $inc: { seq: 1 } } as any,
      { returnDocument: 'after' } as any
    );

    const seq = incRes && incRes.value && typeof incRes.value.seq === 'number' ? incRes.value.seq : (maxNum + 1);
    this.logger.debug('IncidentRepo.getNextId: counter %s incremented, new seq=%d', counterKey, seq);
    const padded = String(seq).padStart(5, '0');
    return `${prefix}-${year}-${padded}`;
  }

  /**
   * Save an incident (create or update)
   */
  public async save(incident: Incident): Promise<Incident> {
    const query = { domainId: incident.id.toString() };
    const incidentDocument = await this.incidentSchema.findOne(query);

    try {
      if (incidentDocument === null) {
        const raw = IncidentMap.toPersistence(incident);

        // If the domainId looks like a UUID or doesn't match expected pattern, generate a proper domainId
        const prefix = config.idGeneration.incident.prefix || 'INC';
        const year = new Date().getFullYear();
        const pattern = new RegExp(createIdRegexString(prefix, year));
        if (!raw.domainId || !pattern.test(raw.domainId)) {
          raw.domainId = await this.getNextId();
          this.logger.info('IncidentRepo.save: assigned generated domainId %s for temp id %s', raw.domainId, incident.id.toString());
        }

        const incidentCreated = await this.incidentSchema.create(raw);
        return IncidentMap.toDomain(incidentCreated)!;
      } else {
        const raw = IncidentMap.toPersistence(incident);
        await this.incidentSchema.updateOne(query, raw);
        // Re-fetch to return the updated domain object
        const updatedDoc = await this.incidentSchema.findOne(query);
        return IncidentMap.toDomain(updatedDoc)!;
      }
    } catch (err) {
      this.logger.error(err);
      throw err;
    }
  }

  /**
   * Find incident by domain id
   */
  public async findByDomainId(incidentId: string): Promise<Incident | null> {
    const query = { domainId: incidentId };
    const incidentRecord = await this.incidentSchema.findOne(query);
    if (incidentRecord != null) {
      return IncidentMap.toDomain(incidentRecord);
    } else {
      return null;
    }
  }

  /**
   * Find all incidents
   */
  public async findAll(): Promise<Incident[]> {
    const incidents = await this.incidentSchema.find();
    return incidents
      .map(item => IncidentMap.toDomain(item))
      .filter((i): i is Incident => i !== null);
  }

  /**
   * Find by arbitrary filters (keeps compatibility)
   */
  public async findByFilters(filters: any): Promise<Incident[]> {
    const query: any = {};

    if (filters.status) query.status = filters.status;
    if (filters.severity) query.severity = filters.severity; // Matches stored string value
    if (filters.incidentTypeId) query.incidentTypeId = filters.incidentTypeId;

    // Date Range: check if incident startTime is within range
    if (filters.start && filters.end) {
      query.startTime = {
        $gte: new Date(filters.start),
        $lte: new Date(filters.end)
      };
    }

    // Filter by vessels involved
    const affectedIds: string[] = [];
    if (filters.vveId) affectedIds.push(filters.vveId);
    if (filters.vvnId) affectedIds.push(filters.vvnId);
    if (filters.vesselId) affectedIds.push(filters.vesselId);
    if (affectedIds.length > 0) {
      query.affectedVves = { $in: affectedIds };
    }

    const records = await this.incidentSchema.find(query);
    return records
      .map(r => IncidentMap.toDomain(r))
      .filter((i): i is Incident => i !== null);
  }

  /**
   * Find by vessel Id
   */
  public async findByVesselId(vesselId: string): Promise<Incident[]> {
    const records = await this.incidentSchema.find({ affectedVves: { $in: [vesselId] } });
    return records.map(r => IncidentMap.toDomain(r)).filter((i): i is Incident => i !== null);
  }

  /**
   * Find by VVN Id
   */
  public async findByVvnId(vvnId: string): Promise<Incident[]> {
    const records = await this.incidentSchema.find({ affectedVves: { $in: [vvnId] } });
    return records.map(r => IncidentMap.toDomain(r)).filter((i): i is Incident => i !== null);
  }

  /**
   * Find by date range
   */
  public async findByDateRange(start: Date, end: Date): Promise<Incident[]> {
    const records = await this.incidentSchema.find({ startTime: { $gte: start, $lte: end } });
    return records.map(r => IncidentMap.toDomain(r)).filter((i): i is Incident => i !== null);
  }

  /**
   * Find by severity
   */
  public async findBySeverity(severity: string): Promise<Incident[]> {
    const records = await this.incidentSchema.find({ severity });
    return records.map(r => IncidentMap.toDomain(r)).filter((i): i is Incident => i !== null);
  }

  /**
   * Find by status
   */
  public async findByStatus(status: string): Promise<Incident[]> {
    const records = await this.incidentSchema.find({ status });
    return records.map(r => IncidentMap.toDomain(r)).filter((i): i is Incident => i !== null);
  }

  /**
   * Find by incident type Id
   */
  public async findByIncidentTypeId(incidentTypeId: string): Promise<Incident[]> {
    const records = await this.incidentSchema.find({ incidentTypeId });
    return records.map(r => IncidentMap.toDomain(r)).filter((i): i is Incident => i !== null);
  }

  /**
   * Delete an incident by id
   */
  public async deleteById(id: string): Promise<boolean> {
    try {
      const res = await this.incidentSchema.findOneAndDelete({ domainId: id }).exec();
      return res != null;
    } catch (err) {
      this.logger.error('IncidentRepo.deleteById error: %o', err);
      throw err;
    }
  }

  /**
   * Find incidents by VVE id (domainId of a VesselVisitExecution)
   */
  public async findByVveId(vveId: string): Promise<Incident[]> {
    const records = await this.incidentSchema.find({ affectedVves: { $in: [vveId] } });
    return records.map(r => IncidentMap.toDomain(r)).filter((i): i is Incident => i !== null);
  }
}
