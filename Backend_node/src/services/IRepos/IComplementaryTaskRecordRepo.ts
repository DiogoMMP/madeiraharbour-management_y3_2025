import type { ComplementaryTaskRecord } from '../../domain/ComplementaryTaskRecord/Entities/ComplementaryTaskRecord.js';

/**
 * Repository interface for ComplementaryTaskRecord aggregate
 */
export default interface IComplementaryTaskRecordRepo {
  /**
   * Saves a ComplementaryTaskRecord to the database
   * If it already exists, updates it; otherwise creates a new record with incremental ID
   */
  save(taskRecord: ComplementaryTaskRecord): Promise<ComplementaryTaskRecord>;

  /**
   * Checks if a ComplementaryTaskRecord exists by its ID
   */
  exists(id: string): Promise<boolean>;

  /**
   * Finds a ComplementaryTaskRecord by its domain ID
   */
  findById(id: string): Promise<ComplementaryTaskRecord | null>;

  /**
   * Finds all ComplementaryTaskRecords
   */
  findAll(): Promise<ComplementaryTaskRecord[]>;

  /**
   * Finds ComplementaryTaskRecords by VVE ID
   */
  findByVVE(vveId: string): Promise<ComplementaryTaskRecord[]>;

  /**
   * Finds ComplementaryTaskRecords by Task Category ID
   */
  findByCategory(taskCategoryId: string): Promise<ComplementaryTaskRecord[]>;

  /**
   * Finds ComplementaryTaskRecords by status
   */
  findByStatus(status: string): Promise<ComplementaryTaskRecord[]>;

  /**
   * Finds active blocking tasks (InProgress or Suspended with Blocking mode)
   */
  findActiveBlockingTasks(): Promise<ComplementaryTaskRecord[]>;

  /**
   * Finds active blocking tasks for a specific VVE
   */
  findActiveBlockingTasksByVVE(vveId: string): Promise<ComplementaryTaskRecord[]>;

  /**
   * Deletes a ComplementaryTaskRecord by its ID
   */
  delete(id: string): Promise<boolean>;
}

