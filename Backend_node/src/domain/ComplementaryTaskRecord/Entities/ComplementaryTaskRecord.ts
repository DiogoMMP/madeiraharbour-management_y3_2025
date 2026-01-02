import { AggregateRoot } from '../../../core/domain/AggregateRoot.js';
import { UniqueEntityID } from '../../../core/domain/UniqueEntityID.js';
import { Result } from '../../../core/logic/Result.js';
import { Guard } from '../../../core/logic/Guard.js';
import { TaskRecordID } from '../ValueObjects/TaskRecordID.js';
import { TaskStartTime } from '../ValueObjects/TaskStartTime.js';
import { TaskEndTime } from '../ValueObjects/TaskEndTime.js';
import { TaskStatus } from '../ValueObjects/TaskStatus.js';
import { TaskExecutionMode } from '../ValueObjects/TaskExecutionMode.js';

export interface ComplementaryTaskRecordProps {
  taskCategoryId: string;          // Reference to ComplementaryTaskCategory
  vveId: string;                   // Reference to VesselVisitExecution
  createdBy: string;               // LogisticsOperator user ID
  assignedStaff: string[];         // Array of Staff IDs
  startTime: TaskStartTime;
  endTime: TaskEndTime;            // Required - end time must be provided
  status: TaskStatus;
  executionMode: TaskExecutionMode; // Parallel or Blocking
  notes?: string;                  // Optional notes about the task
  createdAt: Date;
  updatedAt: Date;
}

/**
 * ComplementaryTaskRecord Aggregate Root
 * Represents a recorded complementary task performed during a vessel visit
 */
export class ComplementaryTaskRecord extends AggregateRoot<ComplementaryTaskRecordProps> {
  
  get taskRecordId(): string {
    return this.id.toString();
  }

  get taskCategoryId(): string {
    return this.props.taskCategoryId;
  }

  get vveId(): string {
    return this.props.vveId;
  }

  get createdBy(): string {
    return this.props.createdBy;
  }

  get assignedStaff(): string[] {
    return [...this.props.assignedStaff];
  }

  get startTime(): TaskStartTime {
    return this.props.startTime;
  }

  get endTime(): TaskEndTime {
    return this.props.endTime;
  }

  get status(): TaskStatus {
    return this.props.status;
  }

  get executionMode(): TaskExecutionMode {
    return this.props.executionMode;
  }

  get notes(): string | undefined {
    return this.props.notes;
  }

  get createdAt(): Date {
    return this.props.createdAt;
  }

  get updatedAt(): Date {
    return this.props.updatedAt;
  }

  private constructor(props: ComplementaryTaskRecordProps, id?: UniqueEntityID) {
    super(props, id);
  }

  /**
   * Update task status
   */
  public updateStatus(newStatus: TaskStatus): Result<void> {
    // Validate status transition
    if (!this.props.status.canTransitionTo(newStatus)) {
      return Result.fail<void>(`Cannot transition from ${this.props.status.value} to ${newStatus.value}`);
    }

    this.props.status = newStatus;
    this.props.updatedAt = new Date();
    return Result.ok<void>();
  }

  /**
   * Start the task (transition to InProgress)
   */
  public start(): Result<void> {
    const newStatus = TaskStatus.create('InProgress');
    if (newStatus.isFailure) {
      return Result.fail<void>(newStatus.error);
    }

    return this.updateStatus(newStatus.getValue());
  }

  /**
   * Complete the task
   */
  public complete(endTime: TaskEndTime): Result<void> {
    // Validate end time is after start time
    if (!endTime.isAfter(this.props.startTime)) {
      return Result.fail<void>('End time must be after start time');
    }

    const newStatus = TaskStatus.create('Completed');
    if (newStatus.isFailure) {
      return Result.fail<void>(newStatus.error);
    }

    const statusUpdate = this.updateStatus(newStatus.getValue());
    if (statusUpdate.isFailure) {
      return statusUpdate;
    }

    this.props.endTime = endTime;
    this.props.updatedAt = new Date();
    return Result.ok<void>();
  }

  /**
   * Cancel the task
   */
  public cancel(): Result<void> {
    const newStatus = TaskStatus.create('Cancelled');
    if (newStatus.isFailure) {
      return Result.fail<void>(newStatus.error);
    }

    return this.updateStatus(newStatus.getValue());
  }

  /**
   * Suspend the task (e.g., waiting for cargo operations to pause)
   */
  public suspend(): Result<void> {
    const newStatus = TaskStatus.create('Suspended');
    if (newStatus.isFailure) {
      return Result.fail<void>(newStatus.error);
    }

    return this.updateStatus(newStatus.getValue());
  }

  /**
   * Resume a suspended task
   */
  public resume(): Result<void> {
    if (!this.props.status.isSuspended()) {
      return Result.fail<void>('Can only resume suspended tasks');
    }

    const newStatus = TaskStatus.create('InProgress');
    if (newStatus.isFailure) {
      return Result.fail<void>(newStatus.error);
    }

    return this.updateStatus(newStatus.getValue());
  }

  /**
   * Update assigned staff
   */
  public updateAssignedStaff(staffIds: string[]): Result<void> {
    if (!staffIds || staffIds.length === 0) {
      return Result.fail<void>('At least one staff member must be assigned');
    }

    this.props.assignedStaff = [...staffIds];
    this.props.updatedAt = new Date();
    return Result.ok<void>();
  }

  /**
   * Update start time
   */
  public updateStartTime(startTime: TaskStartTime): Result<void> {
    // Validate that start time is before end time
    if (!startTime.isBefore(this.props.endTime)) {
      return Result.fail<void>('Start time must be before end time');
    }

    this.props.startTime = startTime;
    this.props.updatedAt = new Date();
    return Result.ok<void>();
  }

  /**
   * Update end time
   */
  public updateEndTime(endTime: TaskEndTime): Result<void> {
    // Validate that end time is after start time
    if (!endTime.isAfter(this.props.startTime)) {
      return Result.fail<void>('End time must be after start time');
    }

    this.props.endTime = endTime;
    this.props.updatedAt = new Date();
    return Result.ok<void>();
  }

  /**
   * Update notes
   */
  public updateNotes(notes: string): Result<void> {
    this.props.notes = notes;
    this.props.updatedAt = new Date();
    return Result.ok<void>();
  }

  /**
   * Calculate task duration in minutes
   */
  public getDurationMinutes(): number {
    const durationMs = this.props.endTime.value.getTime() - this.props.startTime.value.getTime();
    return Math.round(durationMs / (1000 * 60));
  }

  /**
   * Check if task blocks cargo operations
   */
  public blocksCargoOperations(): boolean {
    return this.props.executionMode.isBlocking() && 
           (this.props.status.isInProgress() || this.props.status.isSuspended());
  }

  /**
   * Factory method to create a new ComplementaryTaskRecord
   */
  public static create(
    props: {
      taskCategoryId: string;
      vveId: string;
      createdBy: string;
      assignedStaff: string[];
      startTime: TaskStartTime;
      endTime: TaskEndTime;  // Required
      status?: TaskStatus;
      executionMode: TaskExecutionMode;
      notes?: string;
      createdAt?: Date;
      updatedAt?: Date;
    },
    id?: UniqueEntityID
  ): Result<ComplementaryTaskRecord> {
    // Guard against null/undefined
    const guardedProps = [
      { argument: props.taskCategoryId, argumentName: 'taskCategoryId' },
      { argument: props.vveId, argumentName: 'vveId' },
      { argument: props.createdBy, argumentName: 'createdBy' },
      { argument: props.assignedStaff, argumentName: 'assignedStaff' },
      { argument: props.startTime, argumentName: 'startTime' },
      { argument: props.endTime, argumentName: 'endTime' },
      { argument: props.executionMode, argumentName: 'executionMode' }
    ];

    const guardResult = Guard.againstNullOrUndefinedBulk(guardedProps);
    if (!guardResult.succeeded) {
      return Result.fail<ComplementaryTaskRecord>(guardResult.message);
    }

    // Validate assigned staff array
    if (!Array.isArray(props.assignedStaff) || props.assignedStaff.length === 0) {
      return Result.fail<ComplementaryTaskRecord>('At least one staff member must be assigned');
    }

    // Validate end time (now required)
    if (!props.endTime.isAfter(props.startTime)) {
      return Result.fail<ComplementaryTaskRecord>('End time must be after start time');
    }

    // Default status to Scheduled if not provided
    const status = props.status || TaskStatus.create('Scheduled').getValue();

    const now = new Date();
    const taskRecord = new ComplementaryTaskRecord(
      {
        taskCategoryId: props.taskCategoryId,
        vveId: props.vveId,
        createdBy: props.createdBy,
        assignedStaff: [...props.assignedStaff],
        startTime: props.startTime,
        endTime: props.endTime,
        status,
        executionMode: props.executionMode,
        notes: props.notes,
        createdAt: props.createdAt || now,
        updatedAt: props.updatedAt || now
      },
      id
    );

    return Result.ok<ComplementaryTaskRecord>(taskRecord);
  }
}

