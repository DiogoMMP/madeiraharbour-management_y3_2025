import { Service, Inject } from 'typedi';
import { Document, Model } from 'mongoose';
import type IOperationPlanRepo from '../services/IRepos/IOperationPlanRepo.js';
import { OperationPlan } from '../domain/OperationPlan/Entities/OperationPlan.js';
import type { IOperationPlanPersistence } from '../dataschema/IOperationPlanPersistence.js';
import { OperationPlanMap } from '../mappers/OperationPlanMap.js';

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
   * If it already exists, updates it; otherwise, creates a new record.
   * @param operationPlan - The OperationPlan to save.
   * @returns The saved OperationPlan.
   */
  public async save(operationPlan: OperationPlan): Promise<OperationPlan> {
    const query = { domainId: operationPlan.id.toString() };
    const document = await this.operationPlanSchema.findOne(query);

    try {
      if (document === null) {
        // Create new record
        const rawOperationPlan = OperationPlanMap.toPersistence(operationPlan);
        const createdDocument = await this.operationPlanSchema.create(rawOperationPlan);
        const domainResult = await OperationPlanMap.toDomain(createdDocument);
        if (domainResult === null) {
          throw new Error('Failed to map created OperationPlan to domain');
        }
        return domainResult;
      } else {
        // Update existing record
        const rawOperationPlan = OperationPlanMap.toPersistence(operationPlan);
        document.day = rawOperationPlan.day;
        document.author = rawOperationPlan.author;
        document.algorithm = rawOperationPlan.algorithm;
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
}

