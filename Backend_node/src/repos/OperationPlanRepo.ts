import { Service, Inject } from 'typedi';
import { Document, Model } from 'mongoose';
import type IOperationPlanRepo from '../services/IRepos/IOperationPlanRepo.js';
import { OperationPlan } from '../domain/OperationPlan/Entities/OperationPlan.js';
import type { IOperationPlanPersistence } from '../dataschema/IOperationPlanPersistence.js';
import { OperationPlanMap } from '../mappers/OperationPlanMap.js';
import { UniqueEntityID } from '../core/domain/UniqueEntityID.js';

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
   * Generates the next incremental ID in format OP-1, OP-2, etc.
   * @returns The next available ID.
   */
  private async getNextId(): Promise<string> {
    // Find the document with the highest numeric ID
    const lastDocument = await this.operationPlanSchema
      .findOne({ domainId: { $regex: /^OP-\d+$/ } })
      .sort({ domainId: -1 })
      .exec();

    if (!lastDocument) {
      return 'OP-1';
    }

    // Extract the number from the last ID (e.g., "OP-5" -> 5)
    const lastId = lastDocument.domainId;
    const match = lastId.match(/^OP-(\d+)$/);

    if (!match || !match[1]) {
      // If for some reason the format doesn't match, find max by scanning
      const allDocs = await this.operationPlanSchema.find({ domainId: { $regex: /^OP-\d+$/ } }).exec();
      let maxNum = 0;
      for (const doc of allDocs) {
        const m = doc.domainId.match(/^OP-(\d+)$/);
        if (m && m[1]) {
          const num = parseInt(m[1], 10);
          if (num > maxNum) maxNum = num;
        }
      }
      return `OP-${maxNum + 1}`;
    }

    const nextNum = parseInt(match[1], 10) + 1;
    return `OP-${nextNum}`;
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
   * @param id - The OperationPlan domain ID (e.g., "OP-1").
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
}
