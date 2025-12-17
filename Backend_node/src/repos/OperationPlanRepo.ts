import { Service, Inject } from 'typedi';
import { Document, Model } from 'mongoose';
import type IOperationPlanRepo from '../services/IRepos/IOperationPlanRepo.js';
import { OperationPlan } from '../domain/OperationPlan/Entities/OperationPlan.js';
import type { IOperationPlanPersistence } from '../dataschema/IOperationPlanPersistence.js';
import { OperationPlanMap } from '../mappers/OperationPlanMap.js';
import { UniqueEntityID } from '../core/domain/UniqueEntityID.js';
import config from '../config/index.js';
import { createIdRegexString, generateFirstId, generateNextId, extractSequenceNumber } from '../utils/IdGenerator.js';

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

  /**
   * Generates the next incremental ID in format PREFIX-YEAR-NNNNN.
   * Example: OP-2025-00001, OP-2025-00002, etc.
   * The sequence resets for each year.
   * @returns The next available ID.
   */
  private async getNextId(): Promise<string> {
    const prefix = config.idGeneration.operationPlan.prefix;
    const currentYear = new Date().getFullYear();

    // Find all documents matching the current year pattern
    const documents = await this.operationPlanSchema
      .find({ domainId: { $regex: createIdRegexString(prefix, currentYear) } })
      .exec();

    if (documents.length === 0) {
      return generateFirstId(prefix, currentYear);
    }

    // Find the maximum sequence number for the current year
    let maxNum = 0;
    for (const doc of documents) {
      const seqNum = extractSequenceNumber(doc.domainId, prefix, currentYear);
      if (seqNum !== null && seqNum > maxNum) {
        maxNum = seqNum;
      }
    }

    return generateNextId(prefix, maxNum, currentYear);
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
        // Generate new incremental ID
        const newId = await this.getNextId();

        // Create the OperationPlan with the new incremental ID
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
            createdAt: operationPlan.createdAt
          },
          new UniqueEntityID(newId)
        );

        if (operationPlanWithNewId.isFailure) {
          throw new Error(`Failed to create OperationPlan with new ID: ${operationPlanWithNewId.error}`);
        }

        const rawOperationPlan = OperationPlanMap.toPersistence(operationPlanWithNewId.getValue());
        const createdDocument = await this.operationPlanSchema.create(rawOperationPlan);
        const domainResult = await OperationPlanMap.toDomain(createdDocument);
        if (domainResult === null) {
          throw new Error('Failed to map created OperationPlan to domain');
        }
        return domainResult;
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
        await document.save();
        return operationPlan;
      }
    } catch (err) {
      this.logger.error('Error saving OperationPlan: %o', err);
      return Promise.reject(err);
    }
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
}
