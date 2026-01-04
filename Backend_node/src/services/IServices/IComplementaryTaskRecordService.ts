import { Result } from '../../core/logic/Result.js';
import type { IComplementaryTaskRecordDTO, ICreateComplementaryTaskRecordDTO, IUpdateComplementaryTaskRecordDTO, IUpdateTaskStatusDTO } from '../../dto/IComplementaryTaskRecordDTO.js';

/**
 * Service interface for ComplementaryTaskRecord operations
 */
export default interface IComplementaryTaskRecordService {
  /**
   * Creates a new ComplementaryTaskRecord
   */
  createTask(dto: ICreateComplementaryTaskRecordDTO): Promise<Result<IComplementaryTaskRecordDTO>>;

  /**
   * Gets a ComplementaryTaskRecord by ID
   */
  getTaskById(id: string): Promise<Result<IComplementaryTaskRecordDTO>>;

  /**
   * Gets all ComplementaryTaskRecords
   */
  getAllTasks(): Promise<Result<IComplementaryTaskRecordDTO[]>>;

  /**
   * Gets ComplementaryTaskRecords by VVE ID
   */
  getTasksByVVE(vveId: string): Promise<Result<IComplementaryTaskRecordDTO[]>>;

  /**
   * Gets ComplementaryTaskRecords by Category ID
   */
  getTasksByCategory(taskCategoryId: string): Promise<Result<IComplementaryTaskRecordDTO[]>>;

  /**
   * Gets ComplementaryTaskRecords by Status
   */
  getTasksByStatus(status: string): Promise<Result<IComplementaryTaskRecordDTO[]>>;

  /**
   * Gets active blocking tasks (tasks that are blocking cargo operations)
   */
  getActiveBlockingTasks(): Promise<Result<IComplementaryTaskRecordDTO[]>>;

  /**
   * Gets active blocking tasks for a specific VVE
   */
  getActiveBlockingTasksByVVE(vveId: string): Promise<Result<IComplementaryTaskRecordDTO[]>>;

  /**
   * Updates a ComplementaryTaskRecord
   */
  updateTask(id: string, dto: IUpdateComplementaryTaskRecordDTO): Promise<Result<IComplementaryTaskRecordDTO>>;

  /**
   * Updates task status
   */
  updateTaskStatus(id: string, dto: IUpdateTaskStatusDTO): Promise<Result<IComplementaryTaskRecordDTO>>;

  /**
   * Cancel a task (convenience method for updateTaskStatus with Cancelled status)
   */
  cancelTask(id: string): Promise<Result<IComplementaryTaskRecordDTO>>;

  /**
   * Deletes a ComplementaryTaskRecord
   */
  deleteTask(id: string): Promise<Result<void>>;
}

