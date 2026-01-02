import { Service, Inject } from 'typedi';
import { Document, Model } from 'mongoose';
import type IComplementaryTaskRecordRepo from '../services/IRepos/IComplementaryTaskRecordRepo.js';
import { ComplementaryTaskRecord } from '../domain/ComplementaryTaskRecord/Entities/ComplementaryTaskRecord.js';
import type { IComplementaryTaskRecordPersistence } from '../dataschema/IComplementaryTaskRecordPersistence.js';
import { ComplementaryTaskRecordMap } from '../mappers/ComplementaryTaskRecordMap.js';
import { UniqueEntityID } from '../core/domain/UniqueEntityID.js';
import config from '../config/index.js';

/**
 * Repository implementation for ComplementaryTaskRecord aggregate
 */
@Service()
export default class ComplementaryTaskRecordRepo implements IComplementaryTaskRecordRepo {
  constructor(
    @Inject('complementaryTaskRecordSchema') private schema: Model<IComplementaryTaskRecordPersistence & Document>,
    @Inject('logger') private logger: any
  ) {}

  /**
   * Generates the next incremental ID in format TR-YYYY-NNNNN
   */
  private async getNextId(): Promise<string> {
    const currentYear = new Date().getFullYear();
    const prefix = 'TR';

    // Find existing documents for current year
    const regex = new RegExp(`^${prefix}-${currentYear}-\\d{5}$`);
    const documents = await this.schema.find({ domainId: { $regex: regex } }).select('domainId').exec();

    // Find max sequence number
    let maxNum = 0;
    for (const doc of documents) {
      const match = doc.domainId.match(/^TR-\d{4}-(\d{5})$/);
      if (match && match[1]) {
        const num = parseInt(match[1], 10);
        if (num > maxNum) maxNum = num;
      }
    }

    const nextNum = maxNum + 1;
    const paddedNum = nextNum.toString().padStart(5, '0');
    return `${prefix}-${currentYear}-${paddedNum}`;
  }

  public async save(taskRecord: ComplementaryTaskRecord): Promise<ComplementaryTaskRecord> {
    const currentId = taskRecord.taskRecordId;
    const query = { domainId: currentId };
    const document = await this.schema.findOne(query);

    try {
      if (document === null) {
        // Create new record
        const newId = await this.getNextId();
        const taskRecordWithNewId = ComplementaryTaskRecord.create(
          {
            taskCategoryId: taskRecord.taskCategoryId,
            vveId: taskRecord.vveId,
            createdBy: taskRecord.createdBy,
            assignedStaff: taskRecord.assignedStaff,
            startTime: taskRecord.startTime,
            endTime: taskRecord.endTime,
            status: taskRecord.status,
            executionMode: taskRecord.executionMode,
            notes: taskRecord.notes,
            createdAt: taskRecord.createdAt,
            updatedAt: taskRecord.updatedAt
          },
          new UniqueEntityID(newId)
        );

        if (taskRecordWithNewId.isFailure) {
          return Promise.reject(new Error(`Failed to create ComplementaryTaskRecord: ${taskRecordWithNewId.error}`));
        }

        const rawTaskRecord = ComplementaryTaskRecordMap.toPersistence(taskRecordWithNewId.getValue());
        
        this.logger.debug('[ComplementaryTaskRecordRepo] Creating new record %s', newId);
        this.logger.debug('[ComplementaryTaskRecordRepo] rawTaskRecord.endTime:', rawTaskRecord.endTime);
        
        const createdDocuments = await this.schema.create([rawTaskRecord]);
        const doc = createdDocuments[0];
        
        if (!doc) {
          return Promise.reject(new Error('Failed to create document in database'));
        }
        
        this.logger.debug('[ComplementaryTaskRecordRepo] After create - document.endTime:', doc.endTime);
        
        const domainResult = await ComplementaryTaskRecordMap.toDomain(doc);

        if (!domainResult) {
          return Promise.reject(new Error('Failed to map created ComplementaryTaskRecord to domain'));
        }

        this.logger.info('Created new ComplementaryTaskRecord: %s', newId);
        return domainResult;
      } else {
        // Update existing record
        const rawTaskRecord = ComplementaryTaskRecordMap.toPersistence(taskRecord);
        
        this.logger.debug('[ComplementaryTaskRecordRepo] Updating record %s', currentId);
        this.logger.debug('[ComplementaryTaskRecordRepo] rawTaskRecord.endTime:', rawTaskRecord.endTime);
        
        document.taskCategoryId = rawTaskRecord.taskCategoryId;
        document.vveId = rawTaskRecord.vveId;
        document.createdBy = rawTaskRecord.createdBy;
        document.assignedStaff = rawTaskRecord.assignedStaff;
        document.startTime = rawTaskRecord.startTime;
        document.endTime = rawTaskRecord.endTime;
        document.status = rawTaskRecord.status;
        document.executionMode = rawTaskRecord.executionMode;
        document.notes = rawTaskRecord.notes;
        document.updatedAt = rawTaskRecord.updatedAt;

        this.logger.debug('[ComplementaryTaskRecordRepo] Before save - document.endTime:', document.endTime);
        await document.save();
        this.logger.debug('[ComplementaryTaskRecordRepo] After save - document.endTime:', document.endTime);
        this.logger.info('Updated ComplementaryTaskRecord: %s', currentId);
        return taskRecord;
      }
    } catch (err) {
      this.logger.error('Error saving ComplementaryTaskRecord: %o', err);
      return Promise.reject(err);
    }
  }

  public async exists(id: string): Promise<boolean> {
    const query = { domainId: id };
    const document = await this.schema.findOne(query);
    return !!document;
  }

  public async findById(id: string): Promise<ComplementaryTaskRecord | null> {
    const query = { domainId: id };
    const document = await this.schema.findOne(query);
    if (!document) {
      return null;
    }
    return ComplementaryTaskRecordMap.toDomain(document);
  }

  public async findAll(): Promise<ComplementaryTaskRecord[]> {
    const documents = await this.schema.find().sort({ createdAt: -1 }).exec();
    const results: ComplementaryTaskRecord[] = [];
    for (const doc of documents) {
      const domain = await ComplementaryTaskRecordMap.toDomain(doc);
      if (domain) {
        results.push(domain);
      }
    }
    return results;
  }

  public async findByVVE(vveId: string): Promise<ComplementaryTaskRecord[]> {
    const query = { vveId };
    const documents = await this.schema.find(query).sort({ createdAt: -1 }).exec();
    const results: ComplementaryTaskRecord[] = [];
    for (const doc of documents) {
      const domain = await ComplementaryTaskRecordMap.toDomain(doc);
      if (domain) {
        results.push(domain);
      }
    }
    return results;
  }

  public async findByCategory(taskCategoryId: string): Promise<ComplementaryTaskRecord[]> {
    const query = { taskCategoryId };
    const documents = await this.schema.find(query).sort({ createdAt: -1 }).exec();
    const results: ComplementaryTaskRecord[] = [];
    for (const doc of documents) {
      const domain = await ComplementaryTaskRecordMap.toDomain(doc);
      if (domain) {
        results.push(domain);
      }
    }
    return results;
  }

  public async findByStatus(status: string): Promise<ComplementaryTaskRecord[]> {
    const query = { status };
    const documents = await this.schema.find(query).sort({ createdAt: -1 }).exec();
    const results: ComplementaryTaskRecord[] = [];
    for (const doc of documents) {
      const domain = await ComplementaryTaskRecordMap.toDomain(doc);
      if (domain) {
        results.push(domain);
      }
    }
    return results;
  }

  public async findActiveBlockingTasks(): Promise<ComplementaryTaskRecord[]> {
    const query = {
      executionMode: 'Blocking',
      status: { $in: ['InProgress', 'Suspended'] }
    };
    const documents = await this.schema.find(query).sort({ createdAt: -1 }).exec();
    const results: ComplementaryTaskRecord[] = [];
    for (const doc of documents) {
      const domain = await ComplementaryTaskRecordMap.toDomain(doc);
      if (domain) {
        results.push(domain);
      }
    }
    return results;
  }

  public async findActiveBlockingTasksByVVE(vveId: string): Promise<ComplementaryTaskRecord[]> {
    const query = {
      vveId,
      executionMode: 'Blocking',
      status: { $in: ['InProgress', 'Suspended'] }
    };
    const documents = await this.schema.find(query).sort({ createdAt: -1 }).exec();
    const results: ComplementaryTaskRecord[] = [];
    for (const doc of documents) {
      const domain = await ComplementaryTaskRecordMap.toDomain(doc);
      if (domain) {
        results.push(domain);
      }
    }
    return results;
  }

  public async delete(id: string): Promise<boolean> {
    try {
      const result = await this.schema.deleteOne({ domainId: id }).exec();
      this.logger.info('Deleted ComplementaryTaskRecord: %s (deleted count: %d)', id, result.deletedCount);
      return (result.deletedCount || 0) > 0;
    } catch (err) {
      this.logger.error('Error deleting ComplementaryTaskRecord: %o', err);
      return Promise.reject(err);
    }
  }
}

